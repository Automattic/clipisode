import { useState } from '@wordpress/element';
import { Button, Modal, Notice } from '@wordpress/components';
import { trash } from '@wordpress/icons';

interface DeleteButtonProps {
	label: string;
	description: string;
	onDelete: () => Promise< void >;
	iconOnly?: boolean;
}

export default function DeleteButton( {
	label,
	description,
	onDelete,
	iconOnly,
}: DeleteButtonProps ) {
	const [ open, setOpen ] = useState( false );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );

	const close = () => {
		if ( ! busy ) {
			setOpen( false );
			setError( '' );
		}
	};

	const confirm = async () => {
		setBusy( true );
		setError( '' );
		try {
			await onDelete();
			setOpen( false );
		} catch ( err ) {
			setError(
				err.message || 'Couldn’t delete this item. Please try again.'
			);
		} finally {
			setBusy( false );
		}
	};

	return (
		<>
			<Button
				variant="tertiary"
				size="compact"
				label={ label }
				icon={ trash }
				isDestructive
				onClick={ () => setOpen( true ) }
			>
				{ ! iconOnly && label }
			</Button>
			{ open && (
				<Modal
					title={ `${ label }?` }
					size="small"
					onRequestClose={ close }
				>
					<p>{ description }</p>
					{ error && (
						<Notice status="error" isDismissible={ false }>
							{ error }
						</Notice>
					) }
					<div className="clipisode-modal-actions">
						<Button
							variant="tertiary"
							onClick={ close }
							disabled={ busy }
						>
							Cancel
						</Button>
						<Button
							variant="primary"
							isDestructive
							isBusy={ busy }
							disabled={ busy }
							onClick={ confirm }
						>
							{ label }
						</Button>
					</div>
				</Modal>
			) }
		</>
	);
}
