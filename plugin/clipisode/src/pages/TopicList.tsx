import { useState, useEffect } from '@wordpress/element';
import { Button, Notice, Spinner } from '@wordpress/components';
import { plus } from '@wordpress/icons';
import apiFetch from '@wordpress/api-fetch';
import TopicForm from './TopicForm';
import type { Topic } from '../types';

interface TopicListProps {
	navigate: ( path: string | number ) => void;
}

export default function TopicList( { navigate }: TopicListProps ) {
	const [ topics, setTopics ] = useState< Topic[] >( [] );
	const [ loading, setLoading ] = useState( true );
	const [ error, setError ] = useState( false );

	const load = () => {
		setLoading( true );
		setError( false );
		apiFetch< Topic[] >( { path: '/clipisode/v1/topics' } )
			.then( setTopics )
			.catch( () => setError( true ) )
			.finally( () => setLoading( false ) );
	};

	useEffect( load, [] );

	if ( loading ) {
		return (
			<div className="clipisode-spinner-wrap">
				<Spinner />
			</div>
		);
	}

	if ( error ) {
		return (
			<Notice status="error" isDismissible={ false }>
				<p>Couldn’t load your topics.</p>
				<Button variant="secondary" onClick={ load }>
					Try again
				</Button>
			</Notice>
		);
	}

	if ( ! topics.length ) {
		return <TopicForm firstTopic navigate={ navigate } />;
	}

	return (
		<>
			<div className="clipisode-page-header">
				<h1>
					Topics{ ' ' }
					<span className="clipisode-count">
						{ topics.length.toLocaleString() }
					</span>
				</h1>
				<Button
					variant="primary"
					icon={ plus }
					onClick={ () => navigate( 'new' ) }
				>
					New topic
				</Button>
			</div>
			<div className="clipisode-table-wrap">
				<table className="clipisode-table clipisode-topics">
					<thead>
						<tr>
							<th>Topic</th>
							<th>Links</th>
							<th>Clicks</th>
							<th>Replies</th>
							<th>Status</th>
							<th>Created</th>
						</tr>
					</thead>
					<tbody>
						{ topics.map( ( topic ) => (
							<tr key={ topic.id }>
								<td>
									<a
										className="clipisode-topic-title"
										href={ `#/${ topic.id }` }
									>
										{ topic.title }
									</a>
									{ topic.hosted_by && (
										<span className="clipisode-topic-host">
											Hosted by { topic.hosted_by }
										</span>
									) }
								</td>
								<td data-label="Links">
									{ Number(
										topic.links_count
									).toLocaleString() }
								</td>
								<td data-label="Clicks">
									{ Number( topic.clicks ).toLocaleString() }
								</td>
								<td data-label="Replies">
									{ Number( topic.replies_count ) > 0 ? (
										<a
											href={ `admin.php?page=clipisode-replies&topic_id=${ topic.id }` }
											aria-label={ `View ${ topic.replies_count } replies to ${ topic.title }` }
										>
											{ Number(
												topic.replies_count
											).toLocaleString() }
										</a>
									) : (
										'0'
									) }
								</td>
								<td>
									<span
										className={ `clipisode-status-badge ${ topic.status }` }
									>
										{ topic.status }
									</span>
								</td>
								<td data-label="Created">
									{ new Date(
										topic.created_at
									).toLocaleDateString() }
								</td>
							</tr>
						) ) }
					</tbody>
				</table>
			</div>
		</>
	);
}
