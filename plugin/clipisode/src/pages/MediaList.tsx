import { useState, useEffect, useCallback, useRef } from '@wordpress/element';
import {
	Button,
	Modal,
	Notice,
	SelectControl,
	Spinner,
} from '@wordpress/components';
import apiFetch from '@wordpress/api-fetch';
import { Icon, media, search } from '@wordpress/icons';
import DeleteButton from '../components/DeleteButton';
import type { MediaItem } from '../types';

const TYPE_OPTIONS = [
	{ label: 'All types', value: '' },
	{ label: 'Video', value: 'video' },
	{ label: 'Photo', value: 'photo' },
	{ label: 'Audio', value: 'audio' },
];

const LABEL_OPTIONS = [
	{ label: 'All labels', value: '' },
	{ label: 'Asset', value: 'asset' },
	{ label: 'Original', value: 'original' },
	{ label: 'Intro', value: 'intro' },
	{ label: 'Trim', value: 'trim' },
	{ label: 'Thumbnail', value: 'thumbnail' },
];

function formatBytes( bytes: number | null ): string {
	if ( ! bytes ) {
		return '—';
	}
	if ( bytes < 1024 ) {
		return `${ bytes } B`;
	}
	if ( bytes < 1048576 ) {
		return `${ ( bytes / 1024 ).toFixed( 1 ) } KB`;
	}
	return `${ ( bytes / 1048576 ).toFixed( 1 ) } MB`;
}

function UsedByCell( { item }: { item: MediaItem } ) {
	const usage = item.used_by;
	if ( ! usage ) {
		return <span className="clipisode-status-badge rejected">Unused</span>;
	}

	let href;
	if ( usage.type === 'reply' ) {
		href = 'admin.php?page=clipisode-replies';
		if ( usage.topic_id ) {
			href += `&topic_id=${ usage.topic_id }`;
		}
	} else if ( usage.type === 'output' && ! usage.topic_id ) {
		href = 'admin.php?page=clipisode-clipisodes';
	} else {
		href = `admin.php?page=clipisode#/${ usage.topic_id || usage.id }`;
	}

	const prefix = usage.type.charAt( 0 ).toUpperCase() + usage.type.slice( 1 );
	const detail = usage.topic_title ? ` (${ usage.topic_title })` : '';

	return (
		<a href={ href }>
			<strong>{ prefix }:</strong> { usage.label }
			{ detail }
		</a>
	);
}

interface MediaPreview {
	name: string;
	url: string;
	type: string;
}

function MediaThumbnail( {
	item,
	onPreview,
}: {
	item: MediaItem;
	onPreview: ( preview: MediaPreview ) => void;
} ) {
	const { type, url } = item;
	if ( ! url || ( type !== 'video' && type !== 'photo' ) ) {
		return <>—</>;
	}
	const name = item.used_by?.label || item.label || `media_${ item.id }`;
	const style = {
		width: 64,
		height: 48,
		objectFit: 'cover',
		borderRadius: 4,
	} as const;

	return (
		<button
			type="button"
			aria-label={ `Preview ${ type } ${ item.id }` }
			onClick={ () => onPreview( { name, url, type } ) }
			style={ {
				padding: 0,
				border: 0,
				background: 'none',
				cursor: 'pointer',
			} }
		>
			{ type === 'video' ? (
				<video
					src={ url }
					style={ { ...style, background: '#000' } }
					muted
					preload="metadata"
				/>
			) : (
				<img src={ url } alt="" style={ style } />
			) }
		</button>
	);
}

export default function MediaList() {
	const [ items, setItems ] = useState< MediaItem[] >( [] );
	const [ loading, setLoading ] = useState( true );
	const [ loadError, setLoadError ] = useState( false );
	const [ typeFilter, setTypeFilter ] = useState( '' );
	const [ labelFilter, setLabelFilter ] = useState( '' );
	const [ uploading, setUploading ] = useState( false );
	const [ uploadProgress, setUploadProgress ] = useState( 0 );
	const [ uploadError, setUploadError ] = useState< string | null >( null );
	const [ selectedIds, setSelectedIds ] = useState< Set< number > >(
		new Set()
	);
	const [ previewItem, setPreviewItem ] = useState< MediaPreview | null >(
		null
	);
	const fileInputRef = useRef< HTMLInputElement >( null );

	const isSelectable = ( item: MediaItem ) =>
		item.type === 'video' && !! item.url;

	const toggleSelection = ( id: number ) => {
		setSelectedIds( ( prev ) => {
			const next = new Set( prev );
			if ( next.has( id ) ) {
				next.delete( id );
			} else {
				next.add( id );
			}
			return next;
		} );
	};

	const fetchMedia = useCallback( () => {
		setLoading( true );
		setLoadError( false );
		const params = new URLSearchParams();
		if ( typeFilter ) {
			params.set( 'type', typeFilter );
		}
		if ( labelFilter ) {
			params.set( 'label', labelFilter );
		}
		params.set( 'exclude_label', 'clipisode' );

		apiFetch< MediaItem[] >( { path: `/clipisode/v1/media?${ params }` } )
			.then( setItems )
			.catch( () => setLoadError( true ) )
			.finally( () => setLoading( false ) );
	}, [ typeFilter, labelFilter ] );

	useEffect( () => {
		fetchMedia();
	}, [ fetchMedia ] );

	const handleUpload = useCallback(
		( file: File ) => {
			setUploadError( null );
			setUploading( true );
			setUploadProgress( 0 );

			const formData = new FormData();
			formData.append( 'file', file );

			const xhr = new XMLHttpRequest();
			const root = window.clipisodeAdmin?.rest_root || '/wp-json/';
			const nonce = window.clipisodeAdmin?.nonce || '';

			xhr.upload.addEventListener( 'progress', ( e ) => {
				if ( e.lengthComputable ) {
					setUploadProgress(
						Math.round( ( e.loaded / e.total ) * 100 )
					);
				}
			} );

			xhr.addEventListener( 'load', () => {
				setUploading( false );
				if ( xhr.status >= 200 && xhr.status < 300 ) {
					fetchMedia();
				} else {
					try {
						const err = JSON.parse( xhr.responseText );
						setUploadError( err.message || 'Upload failed.' );
					} catch {
						setUploadError( 'Upload failed.' );
					}
				}
			} );

			xhr.addEventListener( 'error', () => {
				setUploading( false );
				setUploadError( 'Upload failed.' );
			} );

			xhr.open( 'POST', `${ root }clipisode/v1/media` );
			xhr.setRequestHeader( 'X-WP-Nonce', nonce );
			xhr.send( formData );
		},
		[ fetchMedia ]
	);

	const handleDelete = async ( id: number ) => {
		await apiFetch( {
			path: `/clipisode/v1/media/${ id }`,
			method: 'DELETE',
		} );
		setItems( ( prev ) => prev.filter( ( m ) => m.id !== id ) );
	};

	const onFileChange = useCallback(
		( e: React.ChangeEvent< HTMLInputElement > ) => {
			const file = e.target.files?.[ 0 ];
			if ( file ) {
				handleUpload( file );
			}
			if ( fileInputRef.current ) {
				fileInputRef.current.value = '';
			}
		},
		[ handleUpload ]
	);

	if ( loading ) {
		return (
			<div className="clipisode-spinner-wrap">
				<Spinner />
			</div>
		);
	}

	if ( loadError ) {
		return (
			<Notice status="error" isDismissible={ false }>
				<p>Unable to load media.</p>
				<Button variant="secondary" onClick={ fetchMedia }>
					Try again
				</Button>
			</Notice>
		);
	}

	const filtered = !! ( typeFilter || labelFilter );
	const empty = ! items.length && ! filtered;
	const mediaIds = items
		.filter( ( item ) => selectedIds.has( item.id ) )
		.map( ( item ) => item.id );
	const uploadButton = (
		<Button
			variant={ mediaIds.length ? 'secondary' : 'primary' }
			onClick={ () => fileInputRef.current?.click() }
			isBusy={ uploading }
			disabled={ uploading }
		>
			{ uploading ? `Uploading… ${ uploadProgress }%` : 'Upload media' }
		</Button>
	);

	return (
		<>
			<div className="clipisode-page-header">
				<h1>
					Media{ ' ' }
					{ ! empty && (
						<span className="clipisode-count">
							{ items.length.toLocaleString() }
						</span>
					) }
				</h1>
				{ ! empty && (
					<div className="clipisode-actions">
						{ uploadButton }
						{ items.some( isSelectable ) && (
							<Button
								variant="primary"
								href={
									mediaIds.length
										? `admin.php?page=clipisode-clipisodes#/create-clipisode/${ mediaIds.join(
												','
										  ) }`
										: undefined
								}
								disabled={ ! mediaIds.length }
							>
								Create clipisode
								{ mediaIds.length > 0 &&
									` (${ mediaIds.length })` }
							</Button>
						) }
					</div>
				) }
				<input
					ref={ fileInputRef }
					type="file"
					accept="video/*,image/*,audio/*"
					onChange={ onFileChange }
					style={ { display: 'none' } }
				/>
			</div>

			{ uploadError && (
				<div
					className="clipisode-video-error"
					style={ { marginBottom: 12 } }
				>
					{ uploadError }
				</div>
			) }

			{ ! empty && (
				<div className="clipisode-filters">
					<SelectControl
						label="Media type"
						hideLabelFromVision
						value={ typeFilter }
						options={ TYPE_OPTIONS }
						onChange={ setTypeFilter }
						__nextHasNoMarginBottom
						__next40pxDefaultSize
					/>
					<SelectControl
						label="Media label"
						hideLabelFromVision
						value={ labelFilter }
						options={ LABEL_OPTIONS }
						onChange={ setLabelFilter }
						__nextHasNoMarginBottom
						__next40pxDefaultSize
					/>
				</div>
			) }

			{ empty && (
				<div className="clipisode-empty">
					<Icon icon={ media } size={ 32 } />
					<h2>Add media to your library</h2>
					<p>
						Upload videos, images, or audio. Select videos to
						combine them into a clipisode.
					</p>
					<div className="clipisode-actions">{ uploadButton }</div>
				</div>
			) }
			{ filtered && ! items.length && (
				<div className="clipisode-empty">
					<Icon icon={ search } size={ 32 } />
					<h2>No matching media</h2>
					<p>Try a different media type or label.</p>
					<div className="clipisode-actions">
						<Button
							variant="secondary"
							onClick={ () => {
								setTypeFilter( '' );
								setLabelFilter( '' );
							} }
						>
							Clear filters
						</Button>
					</div>
				</div>
			) }
			{ items.length > 0 && (
				<div className="clipisode-table-wrap">
					<table className="clipisode-table">
						<thead>
							<tr>
								<th style={ { width: 30 } }></th>
								<th style={ { width: 80 } }>Preview</th>
								<th>Type</th>
								<th>Label</th>
								<th>Used by</th>
								<th>Parent</th>
								<th>Derivatives</th>
								<th>Size</th>
								<th>MIME</th>
								<th>Storage</th>
								<th>Created</th>
								<th style={ { width: 60 } }></th>
							</tr>
						</thead>
						<tbody>
							{ items.map( ( item ) => (
								<tr key={ item.id }>
									<td>
										{ isSelectable( item ) ? (
											<input
												type="checkbox"
												aria-label={ `Select video ${ item.id }` }
												checked={ selectedIds.has(
													item.id
												) }
												onChange={ () =>
													toggleSelection( item.id )
												}
											/>
										) : null }
									</td>
									<td>
										<MediaThumbnail
											item={ item }
											onPreview={ setPreviewItem }
										/>
									</td>
									<td>
										<span
											className={ `clipisode-status-badge ${ item.type }` }
										>
											{ item.type }
										</span>
									</td>
									<td data-label="Label">{ item.label }</td>
									<td data-label="Used by">
										<UsedByCell item={ item } />
									</td>
									<td data-label="Parent">
										{ item.parent_id
											? `#${ item.parent_id }`
											: '—' }
									</td>
									<td data-label="Derivatives">
										{ Number( item.children_count ) || '—' }
									</td>
									<td data-label="Size">
										{ formatBytes( item.file_size ) }
									</td>
									<td
										data-label="MIME"
										style={ { fontSize: 12 } }
									>
										{ item.mime_type || '—' }
									</td>
									<td data-label="Storage">
										{ item.storage }
									</td>
									<td data-label="Created">
										{ new Date(
											item.created_at
										).toLocaleDateString() }
									</td>
									<td>
										{ item.label === 'asset' && (
											<DeleteButton
												label="Delete asset"
												description="This will permanently delete the asset from Media."
												iconOnly
												onDelete={ () =>
													handleDelete( item.id )
												}
											/>
										) }
									</td>
								</tr>
							) ) }
						</tbody>
					</table>
				</div>
			) }
			{ previewItem && (
				<Modal
					title={ previewItem.name }
					onRequestClose={ () => setPreviewItem( null ) }
					style={ { maxWidth: '90vw', maxHeight: '90vh' } }
				>
					{ previewItem.type === 'video' ? (
						<video
							src={ previewItem.url }
							controls
							autoPlay
							playsInline
							style={ {
								display: 'block',
								maxWidth: '100%',
								maxHeight: 'calc(90vh - 120px)',
								borderRadius: 4,
							} }
						/>
					) : (
						<img
							src={ previewItem.url }
							alt={ previewItem.name }
							style={ {
								display: 'block',
								maxWidth: '100%',
								maxHeight: 'calc(90vh - 120px)',
								borderRadius: 4,
							} }
						/>
					) }
				</Modal>
			) }
		</>
	);
}
