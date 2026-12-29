import { useEffect, useRef, useState } from '@wordpress/element';
import { Button, DropdownMenu, Notice } from '@wordpress/components';
import {
	check,
	copy,
	linkOff,
	moreVertical,
	pencil,
	plus,
} from '@wordpress/icons';
import apiFetch from '@wordpress/api-fetch';
import type { InvitationLink } from '../types';

interface LinkRowProps {
	link: InvitationLink;
	primary: boolean;
	onUpdate: ( link: InvitationLink ) => void;
}

function LinkRow( { link, primary, onUpdate }: LinkRowProps ) {
	const [ draft, setDraft ] = useState< string | null >( null );
	const [ saving, setSaving ] = useState( false );
	const [ copied, setCopied ] = useState( false );
	const [ error, setError ] = useState( '' );
	const inputRef = useRef< HTMLInputElement >( null );
	const config = window.clipisodeAdmin!;
	const prefix = new URL( `${ config.invitation_prefix }/`, config.home_url )
		.href;
	const url = `${ prefix }${ link.slug }/`;
	const editing = draft !== null;
	useEffect( () => {
		if ( editing ) {
			inputRef.current?.select();
		}
	}, [ editing ] );
	const open = link.status === 'open';

	useEffect( () => {
		if ( copied ) {
			const timer = setTimeout( () => setCopied( false ), 3000 );
			return () => clearTimeout( timer );
		}
	}, [ copied ] );

	const copyUrl = async () => {
		setError( '' );
		try {
			await navigator.clipboard.writeText( url );
			setCopied( true );
		} catch {
			setError(
				'Couldn’t copy the link. Select the address and copy it manually.'
			);
		}
	};

	const update = async ( data: { slug: string } | { status: string } ) => {
		setSaving( true );
		setError( '' );
		try {
			const updated = await apiFetch< InvitationLink >( {
				path: `/clipisode/v1/invitation-links/${ link.id }`,
				method: 'PUT',
				data,
			} );
			onUpdate( updated );
			setDraft( null );
			setCopied( false );
		} catch ( err ) {
			setError( err.message || 'Couldn’t update the invitation link.' );
		} finally {
			setSaving( false );
		}
	};

	const cancelEdit = () => {
		setDraft( null );
		setError( '' );
	};

	return (
		<li>
			{ draft !== null ? (
				<form
					className="clipisode-actions clipisode-slug-edit"
					onSubmit={ ( event ) => {
						event.preventDefault();
						if ( draft === link.slug ) {
							cancelEdit();
						} else {
							update( { slug: draft } );
						}
					} }
				>
					<label htmlFor={ `clipisode-link-${ link.id }` }>
						{ prefix }
						<input
							type="text"
							value={ draft }
							aria-label="Invitation link ending"
							maxLength={ 20 }
							id={ `clipisode-link-${ link.id }` }
							ref={ inputRef }
							onChange={ ( event ) =>
								setDraft( event.target.value )
							}
							onKeyDown={ ( event ) => {
								if ( event.key === 'Escape' ) {
									cancelEdit();
								}
							} }
							disabled={ saving }
						/>
					</label>
					<Button
						type="submit"
						variant="primary"
						disabled={ saving || ! draft }
						isBusy={ saving }
					>
						Save
					</Button>
					<Button
						variant="tertiary"
						onClick={ cancelEdit }
						disabled={ saving }
					>
						Cancel
					</Button>
					<p>
						Use letters and numbers only. The old link will stop
						working.
					</p>
				</form>
			) : (
				<div className="clipisode-invitation-row">
					<div className="clipisode-link-info">
						<span className="clipisode-link-url">{ url }</span>
						<div className="clipisode-link-meta">
							<span
								className={ `clipisode-status-badge ${ link.status }` }
							>
								{ link.status }
							</span>
							<span>
								{ Number( link.clicks ).toLocaleString() }{ ' ' }
								{ Number( link.clicks ) === 1
									? 'click'
									: 'clicks' }
							</span>
							<span>
								{ Number(
									link.replies_count
								).toLocaleString() }{ ' ' }
								{ Number( link.replies_count ) === 1
									? 'reply'
									: 'replies' }
							</span>
							<span>
								{ new Date(
									link.created_at
								).toLocaleDateString() }
							</span>
						</div>
					</div>
					<div className="clipisode-actions">
						{ open ? (
							<Button
								variant={ primary ? 'primary' : 'secondary' }
								icon={ copied ? check : copy }
								disabled={ saving }
								onClick={ copyUrl }
								aria-live="polite"
							>
								{ copied ? 'Copied!' : 'Copy link' }
							</Button>
						) : (
							<>
								{ copied && <span role="status">Copied!</span> }
								<Button
									variant="secondary"
									isBusy={ saving }
									disabled={ saving }
									onClick={ () =>
										update( { status: 'open' } )
									}
								>
									Reopen
								</Button>
							</>
						) }
						<Button variant="tertiary" href={ url }>
							Open
						</Button>
						<DropdownMenu
							icon={ moreVertical }
							label={ `Manage link ${ link.slug }` }
							toggleProps={ { disabled: saving } }
							controls={ [
								{
									title: 'Edit link',
									icon: pencil,
									onClick: () => {
										setError( '' );
										setDraft( link.slug );
									},
								},
								{
									title: open ? 'Close link' : 'Copy link',
									icon: open ? linkOff : copy,
									onClick: open
										? () => update( { status: 'closed' } )
										: copyUrl,
								},
							] }
						/>
					</div>
				</div>
			) }
			{ error && (
				<p className="clipisode-link-error" role="alert">
					{ error }
				</p>
			) }
		</li>
	);
}

interface InvitationLinksProps {
	topicId: string;
	initialLinks: InvitationLink[];
	hasReplies: boolean;
}

export default function InvitationLinks( {
	topicId,
	initialLinks,
	hasReplies,
}: InvitationLinksProps ) {
	const [ links, setLinks ] = useState( initialLinks );
	const [ creating, setCreating ] = useState( false );
	const [ error, setError ] = useState( false );
	const firstOpen = links.find( ( item ) => item.status === 'open' );
	const sharing = ! hasReplies && !! firstOpen;

	const createLink = () => {
		setError( false );
		setCreating( true );
		apiFetch< InvitationLink >( {
			path: `/clipisode/v1/topics/${ topicId }/invitation-links`,
			method: 'POST',
		} )
			.then( ( item ) => setLinks( ( prev ) => [ item, ...prev ] ) )
			.catch( () => setError( true ) )
			.finally( () => setCreating( false ) );
	};

	return (
		<section className="clipisode-panel clipisode-invitations">
			<div className="clipisode-section-header">
				<h2>
					{ sharing ? 'Share your invitation' : 'Invitation links' }
					{ links.length > 1 && (
						<span className="clipisode-count">
							{ links.length }
						</span>
					) }
				</h2>
				<Button
					variant={ links.length ? 'tertiary' : 'primary' }
					icon={ plus }
					onClick={ createLink }
					isBusy={ creating }
					disabled={ creating }
				>
					New link
				</Button>
			</div>
			{ sharing && (
				<p>
					Send the link to your guests or open it to try a video reply
					yourself.
				</p>
			) }
			{ ! firstOpen && (
				<p>
					{ links.length
						? 'All links are closed. Reopen a link or create a new one to collect replies.'
						: 'Create a link to invite guests to reply.' }
				</p>
			) }
			{ error && (
				<Notice status="error" isDismissible={ false }>
					Couldn’t create an invitation link. Please try again.
				</Notice>
			) }
			<ul>
				{ links.map( ( item ) => (
					<LinkRow
						key={ item.id }
						link={ item }
						primary={ sharing && item === firstOpen }
						onUpdate={ ( updated ) =>
							setLinks( ( prev ) =>
								prev.map( ( entry ) =>
									entry.id === updated.id ? updated : entry
								)
							)
						}
					/>
				) ) }
			</ul>
		</section>
	);
}
