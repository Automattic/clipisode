import { useState, useRef, useEffect } from '@wordpress/element';
import { Modal, Button, TextControl, Notice } from '@wordpress/components';
import apiFetch from '@wordpress/api-fetch';
import type { Reply } from '../types';

interface ReplyModalProps {
	reply: Reply;
	onClose: () => void;
	onUpdated: ( reply: Reply ) => void;
}

export default function ReplyModal( {
	reply,
	onClose,
	onUpdated,
}: ReplyModalProps ) {
	const [ tag, setTag ] = useState< string >( reply.tag || '' );
	const [ saving, setSaving ] = useState< boolean >( false );
	const [ error, setError ] = useState( false );
	const videoRef = useRef< HTMLVideoElement >( null );

	useEffect( () => {
		videoRef.current?.play();
	}, [] );

	const updateStatus = ( status: string ) => {
		setSaving( true );
		setError( false );
		apiFetch( {
			path: `/clipisode/v1/replies/${ reply.id }`,
			method: 'PUT',
			data: { status, tag },
		} )
			.then( onUpdated )
			.catch( () => setError( true ) )
			.finally( () => setSaving( false ) );
	};

	return (
		<Modal title={ reply.name } onRequestClose={ onClose } size="large">
			<div className="clipisode-modal-body">
				{ reply.video_url && (
					<div className="clipisode-modal-video">
						<video
							ref={ videoRef }
							src={ reply.video_url }
							controls
							playsInline
						/>
					</div>
				) }

				<div className="clipisode-modal-info">
					<dl className="clipisode-modal-meta">
						<dt>Status</dt>
						<dd>
							<span
								className={ `clipisode-status-badge ${ reply.status }` }
							>
								{ reply.status.replace( '_', ' ' ) }
							</span>
						</dd>

						{ reply.social_handle && (
							<>
								<dt>Social</dt>
								<dd>
									{ reply.social_handle } (
									{ reply.social_network })
								</dd>
							</>
						) }

						{ reply.email && (
							<>
								<dt>Email</dt>
								<dd>{ reply.email }</dd>
							</>
						) }

						<dt>Created</dt>
						<dd>
							{ new Date( reply.created_at ).toLocaleString() }
						</dd>

						{ reply.topic_title && (
							<>
								<dt>Topic</dt>
								<dd>{ reply.topic_title }</dd>
							</>
						) }
					</dl>

					{ reply.transcript && (
						<div className="clipisode-modal-transcript">
							{ reply.transcript }
						</div>
					) }

					<TextControl
						label="Tag"
						value={ tag }
						onChange={ setTag }
						__nextHasNoMarginBottom
						__next40pxDefaultSize
					/>

					{ error && (
						<Notice status="error" isDismissible={ false }>
							Couldn’t update this reply. Please try again.
						</Notice>
					) }
					<div className="clipisode-modal-actions">
						<Button
							variant="primary"
							onClick={ () => updateStatus( 'approved' ) }
							disabled={ saving }
						>
							Approve
						</Button>
						<Button
							variant="secondary"
							onClick={ () => updateStatus( 'on_hold' ) }
							disabled={ saving }
						>
							On hold
						</Button>
						<Button
							isDestructive
							variant="secondary"
							onClick={ () => updateStatus( 'rejected' ) }
							disabled={ saving }
						>
							Reject
						</Button>
					</div>
				</div>
			</div>
		</Modal>
	);
}
