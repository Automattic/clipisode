import { useState, useEffect, useRef, useCallback } from '@wordpress/element';
import { Button, Spinner } from '@wordpress/components';
import { Icon, cloudUpload } from '@wordpress/icons';
import apiFetch from '@wordpress/api-fetch';
import type { VideoValue, MediaItem } from '../types';

const ALLOWED_TYPES = [
	'video/mp4',
	'video/quicktime',
	'video/webm',
	'video/x-m4v',
];
const ALLOWED_ACCEPT = '.mp4,.mov,.webm,.m4v';
const MAX_SIZE = 80 * 1024 * 1024;

interface VideoUploaderProps {
	value: VideoValue | null;
	onChange: ( value: VideoValue | null ) => void;
	onBusyChange: ( busy: boolean ) => void;
	videoRef?: React.RefObject< HTMLVideoElement >;
}

interface ValidationResult {
	valid: boolean;
	error?: string;
}

function validateVideo( src: string ): Promise< ValidationResult > {
	return new Promise( ( resolve ) => {
		const videoEl = document.createElement( 'video' );
		videoEl.preload = 'auto';
		videoEl.muted = true;
		videoEl.playsInline = true;
		videoEl.style.display = 'none';
		document.body.appendChild( videoEl );

		const timeout = setTimeout( () => {
			cleanup();
			resolve( { valid: true } );
		}, 10000 );

		const cleanup = () => {
			clearTimeout( timeout );
			videoEl.remove();
		};

		videoEl.onloadeddata = () => {
			const { videoWidth, videoHeight } = videoEl;

			if ( videoWidth && videoHeight && videoWidth >= videoHeight ) {
				cleanup();
				resolve( {
					valid: false,
					error: 'Video must be portrait orientation (taller than wide).',
				} );
				return;
			}

			const audioTracks = ( videoEl as any ).audioTracks;
			const mozHasAudio = ( videoEl as any ).mozHasAudio;

			if ( audioTracks !== undefined ) {
				if ( ! audioTracks.length ) {
					cleanup();
					resolve( {
						valid: false,
						error: 'Video must contain an audio track.',
					} );
					return;
				}
			} else if ( mozHasAudio !== undefined ) {
				if ( ! mozHasAudio ) {
					cleanup();
					resolve( {
						valid: false,
						error: 'Video must contain an audio track.',
					} );
					return;
				}
			}

			cleanup();
			resolve( { valid: true } );
		};

		videoEl.onerror = () => {
			cleanup();
			resolve( {
				valid: false,
				error: 'Could not play this video file.',
			} );
		};

		videoEl.src = src;
	} );
}

function uploadFile(
	file: File,
	onProgress: ( percent: number ) => void
): { promise: Promise< VideoValue >; abort: () => void } {
	const xhr = new XMLHttpRequest();

	const promise = new Promise< VideoValue >( ( resolve, reject ) => {
		const formData = new FormData();
		formData.append( 'video', file );

		xhr.upload.addEventListener( 'progress', ( e ) => {
			if ( e.lengthComputable ) {
				onProgress( Math.round( ( e.loaded / e.total ) * 100 ) );
			}
		} );

		xhr.addEventListener( 'load', () => {
			if ( xhr.status >= 200 && xhr.status < 300 ) {
				resolve( JSON.parse( xhr.responseText ) );
			} else {
				try {
					const err = JSON.parse( xhr.responseText );
					reject( new Error( err.message || 'Upload failed.' ) );
				} catch {
					reject( new Error( 'Upload failed.' ) );
				}
			}
		} );

		xhr.addEventListener( 'error', () =>
			reject( new Error( 'Upload failed.' ) )
		);
		xhr.addEventListener( 'abort', () =>
			reject( new Error( 'Upload cancelled.' ) )
		);

		const root = window.clipisodeAdmin?.rest_root || '/wp-json/';
		const nonce = window.clipisodeAdmin?.nonce || '';

		xhr.open( 'POST', `${ root }clipisode/v1/videos/upload` );
		xhr.setRequestHeader( 'X-WP-Nonce', nonce );
		xhr.send( formData );
	} );

	return { promise, abort: () => xhr.abort() };
}

function deleteAttachment( id: number ): void {
	apiFetch( {
		path: `/clipisode/v1/videos/${ id }`,
		method: 'DELETE',
	} ).catch( () => {} );
}

const modes = [
	{ id: 'none', label: 'None' },
	{ id: 'upload', label: 'Upload file' },
	{ id: 'url', label: 'Import URL' },
	{ id: 'existing', label: 'Use existing' },
] as const;
type Mode = ( typeof modes )[ number ][ 'id' ];

export default function VideoUploader( {
	value,
	onChange,
	videoRef,
	onBusyChange,
}: VideoUploaderProps ) {
	const [ mode, setMode ] = useState< Mode | null >( value ? null : 'none' );
	const [ url, setUrl ] = useState( '' );
	const [ uploading, setUploading ] = useState( false );
	const [ importing, setImporting ] = useState( false );
	const [ progress, setProgress ] = useState( 0 );
	const [ error, setError ] = useState< string | null >( null );
	const [ dragOver, setDragOver ] = useState( false );
	const fileInputRef = useRef< HTMLInputElement >( null );
	const abortRef = useRef< ( () => void ) | null >( null );
	const [ existingMedia, setExistingMedia ] = useState< MediaItem[] >( [] );
	const [ loadingMedia, setLoadingMedia ] = useState( false );

	useEffect( () => {
		if ( mode !== 'existing' || value ) {
			return;
		}
		setLoadingMedia( true );
		Promise.all( [
			apiFetch< MediaItem[] >( {
				path: '/clipisode/v1/media?type=video&label=asset',
			} ),
			apiFetch< MediaItem[] >( {
				path: '/clipisode/v1/media?type=video&label=intro',
			} ),
			apiFetch< MediaItem[] >( {
				path: '/clipisode/v1/media?type=video&label=original',
			} ),
		] )
			.then( ( [ assets, intros, originals ] ) => {
				setExistingMedia(
					[ ...assets, ...intros, ...originals ].filter(
						( m ) => m.url
					)
				);
			} )
			.finally( () => setLoadingMedia( false ) );
	}, [ mode, value ] );

	const handleFile = useCallback(
		async ( file: File ) => {
			setError( null );

			if ( ! ALLOWED_TYPES.includes( file.type ) ) {
				setError( 'Invalid video type. Allowed: MP4, MOV, WebM, M4V.' );
				return;
			}

			if ( file.size > MAX_SIZE ) {
				setError( 'File too large. Maximum 80 MB.' );
				return;
			}

			setUploading( true );
			setProgress( 0 );

			const objectUrl = URL.createObjectURL( file );
			const upload = uploadFile( file, setProgress );
			abortRef.current = upload.abort;

			try {
				const [ uploadResult, validation ] = await Promise.all( [
					upload.promise,
					validateVideo( objectUrl ),
				] );

				URL.revokeObjectURL( objectUrl );

				if ( ! validation.valid ) {
					deleteAttachment( uploadResult.id );
					setError( validation.error || 'Video validation failed.' );
					return;
				}

				onChange( uploadResult );
			} catch ( err: any ) {
				URL.revokeObjectURL( objectUrl );
				if ( err.message !== 'Upload cancelled.' ) {
					setError( err.message || 'Upload failed.' );
				}
			} finally {
				abortRef.current = null;
				setUploading( false );
				setProgress( 0 );
			}
		},
		[ onChange ]
	);

	const handleImportUrl = useCallback( async () => {
		if ( ! url.trim() ) {
			return;
		}

		setError( null );
		setImporting( true );

		try {
			const result = await apiFetch< VideoValue >( {
				path: '/clipisode/v1/videos/sideload',
				method: 'POST',
				data: { url: url.trim() },
			} );

			const validation = await validateVideo( result.url );
			if ( ! validation.valid ) {
				deleteAttachment( result.id );
				setError( validation.error || 'Video validation failed.' );
				return;
			}

			onChange( result );
			setUrl( '' );
		} catch ( err: any ) {
			setError( err.message || 'Import failed.' );
		} finally {
			setImporting( false );
		}
	}, [ url, onChange ] );

	const handleDrop = useCallback(
		( e: React.DragEvent ) => {
			e.preventDefault();
			setDragOver( false );
			const file = e.dataTransfer.files[ 0 ];
			if ( file ) {
				handleFile( file );
			}
		},
		[ handleFile ]
	);

	const handleDragOver = useCallback( ( e: React.DragEvent ) => {
		e.preventDefault();
		setDragOver( true );
	}, [] );

	const handleDragLeave = useCallback( () => {
		setDragOver( false );
	}, [] );

	const handleFileInput = useCallback(
		( e: React.ChangeEvent< HTMLInputElement > ) => {
			const file = e.target.files?.[ 0 ];
			if ( file ) {
				handleFile( file );
			}
			if ( fileInputRef.current ) {
				fileInputRef.current.value = '';
			}
		},
		[ handleFile ]
	);

	const handleRemove = useCallback( () => {
		if ( value && ! value.reused ) {
			deleteAttachment( value.id );
		}
		onChange( null );
	}, [ value, onChange ] );

	const handleModeChange = ( newMode: Mode ) => {
		setError( null );
		if ( value ) {
			handleRemove();
		}
		if ( newMode === 'existing' ) {
			setLoadingMedia( true );
			setExistingMedia( [] );
		}
		setMode( newMode );
	};

	const busy = uploading || importing;

	useEffect( () => {
		onBusyChange( busy );
	}, [ busy, onBusyChange ] );

	return (
		<fieldset className="clipisode-video-uploader">
			<legend className="components-base-control__label">
				Intro video
			</legend>

			<div className="clipisode-video-mode-toggle">
				{ modes.map( ( option ) => (
					<label
						key={ option.id }
						htmlFor={ `clipisode-video-${ option.id }` }
					>
						<input
							id={ `clipisode-video-${ option.id }` }
							type="radio"
							name="clipisode-video-mode"
							checked={ mode === option.id }
							onChange={ () => handleModeChange( option.id ) }
							disabled={ busy }
						/>
						{ option.label }
					</label>
				) ) }
			</div>

			{ value && (
				<div className="clipisode-video-preview">
					<video
						ref={ videoRef }
						src={ value.url }
						controls
						playsInline
					/>
				</div>
			) }

			{ error && <div className="clipisode-video-error">{ error }</div> }

			{ ! value && mode === 'upload' && (
				<>
					<button
						type="button"
						className={ `clipisode-video-dropzone${
							dragOver ? ' drag-over' : ''
						}` }
						disabled={ busy }
						onClick={ () => fileInputRef.current?.click() }
						onDrop={ handleDrop }
						onDragOver={ handleDragOver }
						onDragLeave={ handleDragLeave }
					>
						{ uploading ? (
							<span className="clipisode-video-progress">
								<Spinner />
								<span>Uploading… { progress }%</span>
								<progress
									value={ progress }
									max={ 100 }
									aria-label="Video upload"
								/>
							</span>
						) : (
							<>
								<Icon icon={ cloudUpload } size={ 36 } />
								<span className="clipisode-dropzone-text">
									Drop a video or browse files
								</span>
								<span className="clipisode-dropzone-hint">
									Portrait with audio · MP4, MOV, WebM or M4V
									· Up to 80 MB
								</span>
							</>
						) }
					</button>
					<input
						ref={ fileInputRef }
						type="file"
						accept={ ALLOWED_ACCEPT }
						onChange={ handleFileInput }
						style={ { display: 'none' } }
					/>
				</>
			) }

			{ ! value && mode === 'url' && (
				<div className="clipisode-video-url-input">
					<input
						type="url"
						aria-label="Video URL"
						placeholder="https://example.com/video.mp4"
						value={ url }
						onChange={ ( e ) => setUrl( e.target.value ) }
						disabled={ busy }
						className="components-text-control__input"
					/>
					<Button
						variant="secondary"
						onClick={ handleImportUrl }
						disabled={ busy || ! url.trim() }
						isBusy={ importing }
					>
						Import
					</Button>
				</div>
			) }

			{ ! value && mode === 'existing' && loadingMedia && (
				<div className="clipisode-spinner-wrap">
					<Spinner />
				</div>
			) }
			{ ! value &&
				mode === 'existing' &&
				! loadingMedia &&
				( existingMedia.length === 0 ? (
					<div className="clipisode-media-picker-empty">
						No videos yet. Choose Upload file to add one.
					</div>
				) : (
					<div className="clipisode-media-picker-grid">
						{ existingMedia.map( ( item ) => (
							<button
								key={ item.id }
								type="button"
								className="clipisode-media-picker-card"
								onClick={ () =>
									onChange( {
										id: item.id,
										url: item.url!,
										reused: true,
									} )
								}
							>
								<video
									src={ item.url! }
									muted
									preload="metadata"
								/>
								<span className="clipisode-media-picker-label">
									{ item.used_by?.label || item.label }
								</span>
							</button>
						) ) }
					</div>
				) ) }
		</fieldset>
	);
}
