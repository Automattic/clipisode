import { useState, useEffect } from '@wordpress/element';
import { Button, Notice, SelectControl, Spinner } from '@wordpress/components';
import apiFetch from '@wordpress/api-fetch';
import { Icon, comment, search } from '@wordpress/icons';
import ReplyModal from '../components/ReplyModal';
import type { Reply, Topic } from '../types';

const STATUS_OPTIONS = [
	{ label: 'All statuses', value: '' },
	{ label: 'Unapproved', value: 'unapproved' },
	{ label: 'Approved', value: 'approved' },
	{ label: 'On hold', value: 'on_hold' },
	{ label: 'Rejected', value: 'rejected' },
];

const SORT_OPTIONS = [
	{ label: 'Newest', value: 'desc' },
	{ label: 'Oldest', value: 'asc' },
];

interface ReplyListProps {
	topicId?: string | null;
}

export default function ReplyList( { topicId }: ReplyListProps ) {
	const [ replies, setReplies ] = useState< Reply[] | null >( null );
	const [ topics, setTopics ] = useState< Topic[] | null >(
		topicId ? [] : null
	);
	const [ loading, setLoading ] = useState< boolean >( true );
	const [ loadError, setLoadError ] = useState( false );
	const [ statusFilter, setStatusFilter ] = useState< string >( '' );
	const [ topicFilter, setTopicFilter ] = useState< string >( topicId || '' );
	const [ sortOrder, setSortOrder ] = useState< string >( 'desc' );
	const [ selectedReply, setSelectedReply ] = useState< Reply | null >(
		null
	);
	const [ selected, setSelected ] = useState< number[] >( [] );

	useEffect( () => {
		const controller = new AbortController();
		setLoading( true );
		const params = new URLSearchParams();
		if ( statusFilter ) {
			params.set( 'status', statusFilter );
		}
		if ( topicFilter ) {
			params.set( 'topic_id', topicFilter );
		}
		params.set( 'order', sortOrder );

		apiFetch< Reply[] >( {
			path: `/clipisode/v1/replies?${ params }`,
			signal: controller.signal,
		} )
			.then( ( result ) => {
				setReplies( result );
				setLoading( false );
			} )
			.catch( () => {
				if ( ! controller.signal.aborted ) {
					setLoadError( true );
				}
			} );
		return () => controller.abort();
	}, [ statusFilter, topicFilter, sortOrder ] );

	useEffect( () => {
		if ( ! topicId ) {
			apiFetch< Topic[] >( { path: '/clipisode/v1/topics' } )
				.then( setTopics )
				.catch( () => setLoadError( true ) );
		}
	}, [ topicId ] );

	useEffect( () => {
		setSelected( [] );
	}, [ topicFilter, statusFilter ] );

	const onReplyUpdated = ( updatedReply: Reply ) => {
		setReplies( ( prev ) =>
			prev.map( ( r ) => ( r.id === updatedReply.id ? updatedReply : r ) )
		);
		setSelectedReply( null );
	};

	const bulkAction = ( status: string ) => {
		if ( selected.length === 0 ) {
			return;
		}
		Promise.all(
			selected.map( ( replyId ) =>
				apiFetch< Reply >( {
					path: `/clipisode/v1/replies/${ replyId }`,
					method: 'PUT',
					data: { status },
				} )
			)
		).then( ( updatedReplies: Reply[] ) => {
			setReplies( ( prev ) =>
				prev.map( ( r ) => {
					const updated = updatedReplies.find(
						( u: Reply ) => u.id === r.id
					);
					return updated || r;
				} )
			);
			setSelected( [] );
		} );
	};

	const toggleSelect = ( replyId: number ) => {
		setSelected( ( prev ) =>
			prev.includes( replyId )
				? prev.filter( ( id ) => id !== replyId )
				: [ ...prev, replyId ]
		);
	};

	const toggleAll = () => {
		setSelected( ( prev ) =>
			prev.length === replies.length ? [] : replies.map( ( r ) => r.id )
		);
	};

	if ( loadError ) {
		return (
			<Notice status="error" isDismissible={ false }>
				<p>Unable to load replies.</p>
				<Button
					variant="secondary"
					onClick={ () => window.location.reload() }
				>
					Try again
				</Button>
			</Notice>
		);
	}

	if ( ! replies || ! topics ) {
		return (
			<div className="clipisode-spinner-wrap">
				<Spinner />
			</div>
		);
	}

	const filtered = !! ( statusFilter || ( ! topicId && topicFilter ) );
	const empty = ! loading && ! replies.length && ! filtered;
	const noTopics = ! topicId && ! topics.length;
	const invitationTopic =
		topicId || ( topics.length === 1 ? topics[ 0 ].id : null );
	const topicOptions = [
		{ label: 'All topics', value: '' },
		...topics.map( ( t ) => ( { label: t.title, value: String( t.id ) } ) ),
	];

	return (
		<>
			{ topicId && ! empty && (
				<a
					className="clipisode-back-link"
					href={ `admin.php?page=clipisode#/${ topicId }` }
				>
					← { replies[ 0 ]?.topic_title || 'Back to topic' }
				</a>
			) }
			<div className="clipisode-page-header">
				<h1>
					Replies{ ' ' }
					{ ! empty && ! loading && (
						<span className="clipisode-count">
							{ replies.length.toLocaleString() }
						</span>
					) }
				</h1>
			</div>

			{ ! empty && (
				<div className="clipisode-filters">
					<SelectControl
						label="Reply status"
						hideLabelFromVision
						value={ statusFilter }
						options={ STATUS_OPTIONS }
						onChange={ setStatusFilter }
						__nextHasNoMarginBottom
						__next40pxDefaultSize
					/>
					{ ! topicId && (
						<SelectControl
							label="Topic"
							hideLabelFromVision
							value={ topicFilter }
							options={ topicOptions }
							onChange={ setTopicFilter }
							__nextHasNoMarginBottom
							__next40pxDefaultSize
						/>
					) }
					<SelectControl
						label="Sort replies"
						hideLabelFromVision
						value={ sortOrder }
						options={ SORT_OPTIONS }
						onChange={ setSortOrder }
						__nextHasNoMarginBottom
						__next40pxDefaultSize
					/>

					{ selected.length > 0 && (
						<>
							<span style={ { fontSize: 13, color: '#646970' } }>
								{ selected.length } selected
							</span>
							<Button
								size="compact"
								variant="secondary"
								onClick={ () => bulkAction( 'approved' ) }
							>
								Approve
							</Button>
							<Button
								size="compact"
								variant="secondary"
								onClick={ () => bulkAction( 'rejected' ) }
							>
								Reject
							</Button>
							<Button
								size="compact"
								variant="secondary"
								onClick={ () => bulkAction( 'on_hold' ) }
							>
								On hold
							</Button>
						</>
					) }
				</div>
			) }

			{ empty && (
				<div className="clipisode-empty">
					<Icon icon={ comment } size={ 32 } />
					<h2>
						{ noTopics
							? 'Collect video replies'
							: 'No replies yet' }
					</h2>
					<p>
						{ noTopics
							? 'Create a topic and share its invitation link. You can review replies here.'
							: 'Share your topic’s invitation link to start collecting video replies.' }
					</p>
					<div className="clipisode-actions">
						{ invitationTopic ? (
							<Button
								variant="primary"
								href={ `admin.php?page=clipisode#/${ invitationTopic }` }
							>
								Open topic
							</Button>
						) : (
							<Button
								variant="primary"
								href="admin.php?page=clipisode"
							>
								{ noTopics ? 'Create topic' : 'View topics' }
							</Button>
						) }
					</div>
				</div>
			) }
			{ loading && (
				<div className="clipisode-spinner-wrap">
					<Spinner />
				</div>
			) }
			{ ! loading && filtered && ! replies.length && (
				<div className="clipisode-empty">
					<Icon icon={ search } size={ 32 } />
					<h2>No matching replies</h2>
					<p>
						{ topicId
							? 'Try a different status.'
							: 'Try a different topic or status.' }
					</p>
					<div className="clipisode-actions">
						<Button
							variant="secondary"
							onClick={ () => {
								setStatusFilter( '' );
								setTopicFilter( topicId || '' );
							} }
						>
							Clear filters
						</Button>
					</div>
				</div>
			) }
			{ ! loading && replies.length > 0 && (
				<div className="clipisode-table-wrap">
					<table className="clipisode-table clipisode-all-replies">
						<thead>
							<tr>
								<th>
									<input
										type="checkbox"
										aria-label="Select all replies"
										checked={
											selected.length === replies.length
										}
										onChange={ toggleAll }
									/>
									<span>Select all replies</span>
								</th>
								<th>Name</th>
								{ ! topicId && <th>Topic</th> }
								<th>Tag</th>
								<th>Status</th>
								<th>Transcript</th>
								<th>Created</th>
							</tr>
						</thead>
						<tbody>
							{ replies.map( ( reply ) => (
								<tr key={ reply.id }>
									<td>
										<input
											type="checkbox"
											aria-label={ `Select reply from ${ reply.name }` }
											checked={ selected.includes(
												reply.id
											) }
											onChange={ () =>
												toggleSelect( reply.id )
											}
										/>
									</td>
									<td>
										<Button
											variant="link"
											onClick={ () =>
												setSelectedReply( reply )
											}
										>
											{ reply.name }
										</Button>
									</td>
									{ ! topicId && (
										<td data-label="Topic">
											{ reply.topic_title ? (
												<a
													href={ `admin.php?page=clipisode#/${ reply.topic_id }` }
												>
													{ reply.topic_title }
												</a>
											) : (
												'—'
											) }
										</td>
									) }
									<td data-label="Tag">
										{ reply.tag || '—' }
									</td>
									<td>
										<span
											className={ `clipisode-status-badge ${ reply.status }` }
										>
											{ reply.status.replace( '_', ' ' ) }
										</span>
									</td>
									<td data-label="Transcript">
										<div className="clipisode-transcript-preview">
											{ reply.transcript || '—' }
										</div>
									</td>
									<td data-label="Created">
										{ new Date(
											reply.created_at
										).toLocaleDateString() }
									</td>
								</tr>
							) ) }
						</tbody>
					</table>
				</div>
			) }

			{ selectedReply && (
				<ReplyModal
					reply={ selectedReply }
					onClose={ () => setSelectedReply( null ) }
					onUpdated={ onReplyUpdated }
				/>
			) }
		</>
	);
}
