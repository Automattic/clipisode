import { useState, useEffect, useRef } from '@wordpress/element';
import {
	Button,
	TextControl,
	SelectControl,
	Spinner,
	Notice,
} from '@wordpress/components';
import {
	Icon,
	arrowLeft,
	arrowRight,
	chevronDown,
	settings,
	video as videoIcon,
} from '@wordpress/icons';
import apiFetch from '@wordpress/api-fetch';
import VideoUploader from '../components/VideoUploader';
import SocialImagePicker from '../components/SocialImagePicker';
import type { Topic, VideoValue, CustomTermsItem, Host, Theme } from '../types';

interface TopicFormProps {
	id?: string;
	firstTopic?: boolean;
	navigate: ( path: string | number ) => void;
}

function FirstTopicGuide() {
	return (
		<aside className="clipisode-guide" aria-label="How Clipisode works">
			<div className="clipisode-guide-art" />
			<ol>
				<li>
					<h2>Share your invitation</h2>
					<p>Guests can record or upload a video using your link.</p>
				</li>
				<li>
					<h2>Review the replies</h2>
					<p>Watch the videos and approve your favorites.</p>
				</li>
				<li>
					<h2>Create a clipisode</h2>
					<p>Arrange the clips and export them as one video.</p>
				</li>
			</ol>
		</aside>
	);
}

export default function TopicForm( {
	id,
	firstTopic = false,
	navigate,
}: TopicFormProps ) {
	const [ form, setForm ] = useState( {
		title: '',
		hosted_by: '',
		custom_terms_id: '',
		invitation_id: '',
	} );
	const [ video, setVideo ] = useState< VideoValue | null >( null );
	const [ socialImage, setSocialImage ] = useState< {
		id: number;
		url: string;
	} | null >( null );
	const [ customTerms, setCustomTerms ] = useState< CustomTermsItem[] >( [] );
	const [ themes, setThemes ] = useState< Theme[] >( [] );
	const [ hostNames, setHostNames ] = useState< string[] >( [] );
	const introVideoRef = useRef< HTMLVideoElement >( null );
	const [ loading, setLoading ] = useState( true );
	const [ loadError, setLoadError ] = useState( false );
	const [ videoBusy, setVideoBusy ] = useState( false );
	const [ imageBusy, setImageBusy ] = useState( false );
	const [ saving, setSaving ] = useState( false );
	const [ error, setError ] = useState< string | null >( null );

	useEffect( () => {
		Promise.all( [
			apiFetch< CustomTermsItem[] >( {
				path: '/clipisode/v1/terms/custom',
			} ),
			apiFetch< Host[] >( { path: '/clipisode/v1/hosts' } ),
			apiFetch< Theme[] >( { path: '/clipisode/v1/themes' } ),
			id
				? apiFetch< Topic >( { path: `/clipisode/v1/topics/${ id }` } )
				: null,
		] )
			.then( ( [ terms, hosts, themeList, topic ] ) => {
				setCustomTerms( terms );
				setHostNames( hosts.map( ( host ) => host.name ) );
				setThemes( themeList );

				if ( topic ) {
					setForm( {
						title: topic.title,
						hosted_by: topic.hosted_by || '',
						custom_terms_id: topic.custom_terms_id
							? String( topic.custom_terms_id )
							: '',
						invitation_id: topic.invitation_id
							? String( topic.invitation_id )
							: '',
					} );
					if ( topic.intro_media_id && topic.intro_video_url ) {
						setVideo( {
							id: topic.intro_media_id,
							url: topic.intro_video_url,
							reused: true,
						} );
					}
					if (
						topic.social_image_media_id &&
						topic.social_image_url
					) {
						setSocialImage( {
							id: topic.social_image_media_id,
							url: topic.social_image_url,
						} );
					}
				} else {
					const defaultHost = hosts.find(
						( host ) => host.is_default
					);
					const defaultTheme =
						themeList.find( ( theme ) => theme.is_default ) ||
						themeList[ 0 ];
					setForm( ( prev ) => ( {
						...prev,
						hosted_by: defaultHost?.name || '',
						invitation_id: defaultTheme
							? String( defaultTheme.id )
							: '',
					} ) );
				}
			} )
			.catch( () => setLoadError( true ) )
			.finally( () => setLoading( false ) );
	}, [ id ] );

	const updateField = ( field: keyof typeof form ) => ( value: string ) => {
		setForm( ( prev ) => ( { ...prev, [ field ]: value } ) );
	};

	const handleSubmit = ( event: React.FormEvent ) => {
		event.preventDefault();
		if ( ! form.title.trim() ) {
			setError( 'Enter a topic title.' );
			return;
		}
		setSaving( true );
		setError( null );
		apiFetch< Topic >( {
			path: id ? `/clipisode/v1/topics/${ id }` : '/clipisode/v1/topics',
			method: id ? 'PUT' : 'POST',
			data: {
				...form,
				hosted_by: form.hosted_by.trim(),
				custom_terms_id: form.custom_terms_id || null,
				invitation_id: form.invitation_id || null,
				intro_media_id: video?.id || null,
				social_image_media_id: socialImage?.id || null,
			},
		} )
			.then( ( topic ) => navigate( String( topic.id ) ) )
			.catch( () =>
				setError( 'Couldn’t save this topic. Please try again.' )
			)
			.finally( () => setSaving( false ) );
	};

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
				<p>Couldn’t load the topic settings.</p>
				<Button
					variant="secondary"
					onClick={ () => window.location.reload() }
				>
					Try again
				</Button>
			</Notice>
		);
	}

	const selectedTheme = themes.find(
		( theme ) => String( theme.id ) === form.invitation_id
	);
	const heading = id ? 'Edit topic' : 'New topic';
	const backUrl = id ? `#/${ id }` : '#/';

	return (
		<>
			{ ! firstTopic && (
				<a className="clipisode-back-link" href={ backUrl }>
					<Icon icon={ arrowLeft } size={ 18 } />
					{ id ? 'Back to topic' : 'All topics' }
				</a>
			) }
			<div
				className={
					firstTopic ? 'clipisode-welcome' : 'clipisode-topic-editor'
				}
			>
				<div className="clipisode-topic-form">
					<header>
						{ firstTopic && (
							<span className="clipisode-wordmark">
								Clipisode
							</span>
						) }
						<h1>
							{ firstTopic ? 'Create your first topic' : heading }
						</h1>
						{ firstTopic && (
							<p>
								Ask one question and turn your guests’ video
								replies into a clipisode.
							</p>
						) }
					</header>
					<form id="clipisode-topic-fields" onSubmit={ handleSubmit }>
						<TextControl
							label="Topic title"
							value={ form.title }
							placeholder="What’s the best advice you’ve received?"
							onChange={ updateField( 'title' ) }
							required
							__nextHasNoMarginBottom
							__next40pxDefaultSize
						/>
						<TextControl
							label="Hosted by"
							value={ form.hosted_by }
							onChange={ updateField( 'hosted_by' ) }
							list="clipisode-hosts"
							autoComplete="off"
							__nextHasNoMarginBottom
							__next40pxDefaultSize
						/>
						<datalist id="clipisode-hosts">
							{ hostNames.map( ( name ) => (
								<option key={ name } value={ name } />
							) ) }
						</datalist>
					</form>
					<div className="clipisode-topic-options">
						<details open={ !! id }>
							<summary>
								<Icon icon={ videoIcon } size={ 20 } />
								Intro video and social image
								<Icon icon={ chevronDown } size={ 20 } />
							</summary>
							<div className="clipisode-option-fields">
								<VideoUploader
									value={ video }
									onChange={ setVideo }
									onBusyChange={ setVideoBusy }
									videoRef={ introVideoRef }
								/>
								<SocialImagePicker
									value={ socialImage }
									videoRef={ introVideoRef }
									hasVideo={ Boolean( video ) }
									onChange={ setSocialImage }
									uploading={ imageBusy }
									setUploading={ setImageBusy }
								/>
							</div>
						</details>
						<details>
							<summary>
								<Icon icon={ settings } size={ 20 } />
								Invitation theme and terms
								<Icon icon={ chevronDown } size={ 20 } />
							</summary>
							<div className="clipisode-option-fields">
								{ themes.length > 1 ? (
									<SelectControl
										label="Invitation theme"
										value={ form.invitation_id }
										options={ themes.map( ( theme ) => ( {
											label:
												theme.title +
												( theme.is_default
													? ' (default)'
													: '' ),
											value: String( theme.id ),
										} ) ) }
										onChange={ updateField(
											'invitation_id'
										) }
										__nextHasNoMarginBottom
										__next40pxDefaultSize
									/>
								) : (
									<p>
										<strong>
											{ selectedTheme?.title }
										</strong>
										{ selectedTheme?.edit_url && (
											<>
												{ ' ' }
												·{ ' ' }
												<a
													href={
														selectedTheme.edit_url
													}
													target="_blank"
													rel="noreferrer"
												>
													Edit theme
												</a>
											</>
										) }
									</p>
								) }
								{ customTerms.length > 0 ? (
									<SelectControl
										label="Additional terms"
										value={ form.custom_terms_id }
										options={ [
											{ label: 'None', value: '' },
											...customTerms.map( ( item ) => ( {
												label: item.title,
												value: String( item.id ),
											} ) ),
										] }
										onChange={ updateField(
											'custom_terms_id'
										) }
										help="Brand terms are included automatically."
										__nextHasNoMarginBottom
										__next40pxDefaultSize
									/>
								) : (
									<p>
										Brand terms are included automatically.{ ' ' }
										<a
											href="post-new.php?post_type=clipisode_terms"
											target="_blank"
											rel="noreferrer"
										>
											Create custom terms
										</a>
									</p>
								) }
							</div>
						</details>
					</div>
					{ error && (
						<Notice status="error" isDismissible={ false }>
							{ error }
						</Notice>
					) }
					<div className="clipisode-actions">
						<Button
							variant="primary"
							type="submit"
							form="clipisode-topic-fields"
							isBusy={ saving }
							disabled={ saving || videoBusy || imageBusy }
							icon={ ! id ? arrowRight : undefined }
							iconPosition="right"
							__next40pxDefaultSize
						>
							{ id
								? 'Save changes'
								: 'Create topic and get link' }
						</Button>
						{ ! firstTopic && (
							<Button variant="tertiary" href={ backUrl }>
								Cancel
							</Button>
						) }
					</div>
				</div>
				{ firstTopic && <FirstTopicGuide /> }
			</div>
		</>
	);
}
