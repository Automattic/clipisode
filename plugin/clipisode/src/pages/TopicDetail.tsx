import { useState, useEffect } from '@wordpress/element';
import { Button, Modal, Notice, Spinner } from '@wordpress/components';
import { Icon, arrowLeft, comment, pencil, video } from '@wordpress/icons';
import apiFetch from '@wordpress/api-fetch';
import DeleteButton from '../components/DeleteButton';
import InvitationLinks from '../components/InvitationLinks';
import ReplyModal from '../components/ReplyModal';
import type { Topic, InvitationLink, Reply } from '../types';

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

interface TopicDetailProps {
	id: string;
	navigate: ( path: string | number ) => void;
}

export default function TopicDetail( { id, navigate }: TopicDetailProps ) {
	const [ topic, setTopic ] = useState< Topic | null >( null );
	const [ links, setLinks ] = useState< InvitationLink[] >( [] );
	const [ replies, setReplies ] = useState< Reply[] >( [] );
	const [ loading, setLoading ] = useState( true );
	const [ error, setError ] = useState( '' );
	const [ selectedReply, setSelectedReply ] = useState< Reply | null >(
		null
	);
	const [ excluded, setExcluded ] = useState< Set< number > >( new Set() );
	const [ previewOutput, setPreviewOutput ] = useState< {
		name: string;
		url: string;
	} | null >( null );

	const load = () => {
		setLoading( true );
		setError( '' );
		Promise.all( [
			apiFetch< Topic >( { path: `/clipisode/v1/topics/${ id }` } ),
			apiFetch< InvitationLink[] >( {
				path: `/clipisode/v1/topics/${ id }/invitation-links`,
			} ),
			apiFetch< Reply[] >( {
				path: `/clipisode/v1/replies?topic_id=${ id }`,
			} ),
		] )
			.then( ( [ details, invitations, responses ] ) => {
				setTopic( details );
				setLinks( invitations );
				setReplies( responses );
			} )
			.catch( ( err ) =>
				setError( err.message || 'Couldn’t load this topic.' )
			)
			.finally( () => setLoading( false ) );
	};

	useEffect( load, [ id ] );

	const deleteTopic = async () => {
		await apiFetch( {
			path: `/clipisode/v1/topics/${ id }`,
			method: 'DELETE',
		} );
		navigate( '' );
	};

	const deleteOutput = async ( outputId: number ) => {
		await apiFetch( {
			path: `/clipisode/v1/outputs/${ outputId }`,
			method: 'DELETE',
		} );
		setTopic( ( prev ) => ( {
			...prev,
			outputs: prev.outputs.filter(
				( output ) => output.id !== outputId
			),
		} ) );
	};

	const selectReply = ( replyId: number, include: boolean ) => {
		setExcluded( ( prev ) => {
			const next = new Set( prev );
			if ( include ) {
				next.delete( replyId );
			} else {
				next.add( replyId );
			}
			return next;
		} );
	};

	const onReplyUpdated = ( updated: Reply ) => {
		setReplies( ( prev ) =>
			prev.map( ( item ) => ( item.id === updated.id ? updated : item ) )
		);
		if (
			updated.status === 'approved' &&
			selectedReply?.status !== 'approved'
		) {
			selectReply( updated.id, true );
		}
		setSelectedReply( null );
	};

	if ( loading ) {
		return (
			<div className="clipisode-spinner-wrap">
				<Spinner />
			</div>
		);
	}

	const backLink = (
		<a className="clipisode-back-link" href="#/">
			<Icon icon={ arrowLeft } size={ 18 } /> All topics
		</a>
	);

	if ( ! topic || error ) {
		return (
			<>
				{ backLink }
				<Notice status="error" isDismissible={ false }>
					<p>{ error }</p>
					<Button variant="secondary" onClick={ load }>
						Try again
					</Button>
				</Notice>
			</>
		);
	}

	const approved = replies.filter( ( reply ) => reply.status === 'approved' );
	const mediaIds = approved
		.filter( ( reply ) => reply.media_id && ! excluded.has( reply.id ) )
		.map( ( reply ) => reply.media_id );
	const selectedCount = mediaIds.length;
	if ( topic.intro_media_id ) {
		mediaIds.unshift( topic.intro_media_id );
	}
	const hasReplies = replies.length > 0;
	const hasTags = replies.some( ( reply ) => reply.tag );
	const hasTranscripts = replies.some( ( reply ) => reply.transcript );
	const invitations = (
		<InvitationLinks
			topicId={ id }
			initialLinks={ links }
			hasReplies={ hasReplies }
		/>
	);

	return (
		<>
			{ backLink }
			<div className="clipisode-page-header clipisode-topic-header">
				<h1>{ topic.title }</h1>
				<Button
					variant="secondary"
					icon={ pencil }
					href={ `#/${ id }/edit` }
				>
					Edit topic
				</Button>
			</div>
			<div className="clipisode-detail-grid">
				<main className="clipisode-detail-main">
					{ ! hasReplies && invitations }
					<section className="clipisode-panel clipisode-reply-panel">
						<div className="clipisode-section-header">
							<h2>
								Replies{ ' ' }
								<span className="clipisode-count">
									{ replies.length }
								</span>
							</h2>
							{ hasReplies && (
								<div className="clipisode-actions">
									<Button
										variant="tertiary"
										href={ `admin.php?page=clipisode-replies&topic_id=${ id }` }
									>
										Manage replies
									</Button>
									{ selectedCount > 0 && (
										<Button
											icon={ video }
											variant="primary"
											href={ `admin.php?page=clipisode-clipisodes#/create-clipisode/${ id }/${ mediaIds.join(
												','
											) }` }
										>
											Create clipisode ({ selectedCount })
										</Button>
									) }
								</div>
							) }
						</div>
						{ ! hasReplies ? (
							<div className="clipisode-waiting">
								<Icon icon={ comment } size={ 32 } />
								<h3>Waiting for replies</h3>
								<p>
									When a guest replies, you can watch and
									approve their video here.
								</p>
								<Button variant="secondary" onClick={ load }>
									Check for replies
								</Button>
							</div>
						) : (
							<>
								{ ! approved.length && (
									<p>
										Open a reply to review it. Approve the
										videos you want to include in your
										clipisode.
									</p>
								) }
								{ approved.length > 0 && (
									<p aria-live="polite">
										{ approved.length } approved ·{ ' ' }
										{ selectedCount } selected
										{ selectedCount > 0 &&
										topic.intro_media_id
											? ' + intro video'
											: '' }
									</p>
								) }
								<div className="clipisode-table-wrap">
									<table className="clipisode-table clipisode-replies-table">
										<thead>
											<tr>
												{ approved.length > 0 && (
													<th
														scope="col"
														aria-label="Include in clipisode"
													/>
												) }
												<th>Name</th>
												<th>Status</th>
												{ hasTags && <th>Tag</th> }
												{ hasTranscripts && (
													<th>Transcript</th>
												) }
												<th>Received</th>
											</tr>
										</thead>
										<tbody>
											{ replies.map( ( reply ) => (
												<tr
													key={ reply.id }
													className="clickable"
													onClick={ () =>
														setSelectedReply(
															reply
														)
													}
												>
													{ approved.length > 0 && (
														<td
															onClick={ (
																event
															) =>
																event.stopPropagation()
															}
														>
															{ reply.status ===
																'approved' &&
																!! reply.media_id && (
																	<input
																		type="checkbox"
																		aria-label={ `Include ${ reply.name } in clipisode` }
																		checked={
																			! excluded.has(
																				reply.id
																			)
																		}
																		onChange={ (
																			event
																		) =>
																			selectReply(
																				reply.id,
																				event
																					.target
																					.checked
																			)
																		}
																	/>
																) }
														</td>
													) }
													<td>
														<Button
															variant="link"
															icon={ video }
														>
															{ reply.name }
														</Button>
													</td>
													<td>
														<span
															className={ `clipisode-status-badge ${ reply.status }` }
														>
															{ reply.status.replace(
																'_',
																' '
															) }
														</span>
													</td>
													{ hasTags && (
														<td data-label="Tag">
															{ reply.tag || '—' }
														</td>
													) }
													{ hasTranscripts && (
														<td data-label="Transcript">
															<div className="clipisode-transcript-preview">
																{ reply.transcript ||
																	'—' }
															</div>
														</td>
													) }
													<td data-label="Received">
														{ new Date(
															reply.created_at
														).toLocaleDateString() }
													</td>
												</tr>
											) ) }
										</tbody>
									</table>
								</div>
							</>
						) }
					</section>
					{ topic.outputs.length > 0 && (
						<section className="clipisode-panel">
							<div className="clipisode-section-header">
								<h2>
									Clipisodes{ ' ' }
									<span className="clipisode-count">
										{ topic.outputs.length }
									</span>
								</h2>
							</div>
							<div className="clipisode-table-wrap">
								<table className="clipisode-table">
									<thead>
										<tr>
											<th>Name</th>
											<th>Clips</th>
											<th>Size</th>
											<th>Created</th>
											<th></th>
										</tr>
									</thead>
									<tbody>
										{ topic.outputs.map( ( o ) => (
											<tr key={ o.id }>
												<td>
													{ o.url ? (
														<button
															type="button"
															style={ {
																background:
																	'none',
																border: 'none',
																padding: 0,
																color: '#2271b1',
																cursor: 'pointer',
																font: 'inherit',
																textAlign:
																	'left',
															} }
															onClick={ () =>
																setPreviewOutput(
																	{
																		name: o.name,
																		url: o.url!,
																	}
																)
															}
														>
															{ o.name }
														</button>
													) : (
														o.name
													) }
												</td>
												<td data-label="Clips">
													{ o.clips_count || '—' }
												</td>
												<td data-label="Size">
													{ formatBytes(
														o.file_size
													) }
												</td>
												<td data-label="Created">
													{ new Date(
														o.created_at
													).toLocaleDateString() }
												</td>
												<td>
													<div className="clipisode-actions clipisode-link-actions">
														{ o.has_composition && (
															<Button
																variant="tertiary"
																size="compact"
																href={ `admin.php?page=clipisode-clipisodes#/compose/${ o.id }` }
															>
																Edit preview
															</Button>
														) }
														{ o.preview_url && (
															<a
																className="components-button is-tertiary is-compact"
																href={
																	o.preview_url
																}
																target="_blank"
																rel="noreferrer"
															>
																Preview
															</a>
														) }
														{ o.url && (
															<a
																className="components-button is-tertiary is-compact"
																href={ o.url }
																download={ `${ o.slug }.mp4` }
															>
																Download
															</a>
														) }
														<DeleteButton
															label="Delete clipisode"
															description={ `“${ o.name }” and its rendered video will be permanently deleted.` }
															iconOnly
															onDelete={ () =>
																deleteOutput(
																	o.id
																)
															}
														/>
													</div>
												</td>
											</tr>
										) ) }
									</tbody>
								</table>
							</div>
						</section>
					) }
					{ hasReplies && invitations }
				</main>
				<aside className="clipisode-detail-sidebar">
					<section className="clipisode-panel">
						<h2>Topic details</h2>
						<dl className="clipisode-detail-meta">
							<dt>Hosted by</dt>
							<dd>{ topic.hosted_by || '—' }</dd>
							<dt>Created</dt>
							<dd>
								{ new Date(
									topic.created_at
								).toLocaleDateString() }
							</dd>
							<dt>Total clicks</dt>
							<dd>{ Number( topic.clicks ).toLocaleString() }</dd>
							<dt>Theme</dt>
							<dd>
								{ topic.invitation_edit_url ? (
									<a
										href={ topic.invitation_edit_url }
										target="_blank"
										rel="noreferrer"
									>
										{ topic.invitation_title }
									</a>
								) : (
									topic.invitation_title || '—'
								) }
							</dd>

							<dt>Terms</dt>
							<dd>
								{ topic.brand_terms_url ? (
									<a
										href={ topic.brand_terms_url }
										target="_blank"
										rel="noreferrer"
									>
										{ topic.brand_terms_title }
									</a>
								) : (
									topic.brand_terms_title || '—'
								) }
								{ topic.custom_terms_title && (
									<>
										{ ', ' }
										{ topic.custom_terms_url ? (
											<a
												href={ topic.custom_terms_url }
												target="_blank"
												rel="noreferrer"
											>
												{ topic.custom_terms_title }
											</a>
										) : (
											topic.custom_terms_title
										) }
									</>
								) }
							</dd>
						</dl>
						{ topic.intro_video_url && (
							<video
								src={ topic.intro_video_url }
								aria-label="Intro video"
								controls
								playsInline
							/>
						) }
						{ ! hasReplies && (
							<DeleteButton
								label="Delete topic"
								description="This will permanently delete the topic, invitation links, replies and clipisodes."
								onDelete={ deleteTopic }
							/>
						) }
					</section>
				</aside>
			</div>

			{ selectedReply && (
				<ReplyModal
					reply={ selectedReply }
					onClose={ () => setSelectedReply( null ) }
					onUpdated={ onReplyUpdated }
				/>
			) }

			{ previewOutput && (
				<Modal
					title={ previewOutput.name }
					onRequestClose={ () => setPreviewOutput( null ) }
					style={ { maxWidth: '90vw', maxHeight: '90vh' } }
				>
					<video
						src={ previewOutput.url }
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
				</Modal>
			) }
		</>
	);
}
