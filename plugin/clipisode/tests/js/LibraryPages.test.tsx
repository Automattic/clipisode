import { fireEvent, render, screen } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import ClipisodeList from '../../src/pages/ClipisodeList';
import MediaList from '../../src/pages/MediaList';
import ReplyList from '../../src/pages/ReplyList';

jest.mock( '@wordpress/api-fetch', () => jest.fn() );

const mockApi = jest.mocked( apiFetch );

beforeEach( () => {
	mockApi.mockReset().mockResolvedValue( [] );
} );

describe( 'Replies', () => {
	it.each( [
		[ [], 'Create topic', 'admin.php?page=clipisode' ],
		[ [ { id: 7 } ], 'Open topic', 'admin.php?page=clipisode#/7' ],
		[ [ { id: 7 }, { id: 8 } ], 'View topics', 'admin.php?page=clipisode' ],
	] )( 'offers a next step for topics %j', async ( topics, name, href ) => {
		mockApi.mockImplementation( async ( { path } ) =>
			path === '/clipisode/v1/topics' ? topics : []
		);
		render( <ReplyList /> );
		expect( await screen.findByRole( 'link', { name } ) ).toHaveAttribute(
			'href',
			href
		);
		expect( screen.queryByRole( 'combobox' ) ).not.toBeInTheDocument();
	} );

	it( 'keeps the current topic when clearing a status filter', async () => {
		const reply = {
			id: 3,
			name: 'Jamie',
			topic_title: 'Summer plans',
			status: 'approved',
			created_at: '2026-03-01',
		};
		mockApi
			.mockResolvedValueOnce( [ reply ] )
			.mockResolvedValueOnce( [] )
			.mockResolvedValueOnce( [ reply ] );
		render( <ReplyList topicId="7" /> );
		expect(
			await screen.findByRole( 'link', { name: /Summer plans/ } )
		).toHaveAttribute( 'href', 'admin.php?page=clipisode#/7' );
		fireEvent.click(
			screen.getByRole( 'checkbox', { name: 'Select reply from Jamie' } )
		);
		fireEvent.change( screen.getByLabelText( 'Reply status' ), {
			target: { value: 'rejected' },
		} );
		fireEvent.click(
			await screen.findByRole( 'button', { name: 'Clear filters' } )
		);
		expect(
			await screen.findByRole( 'button', { name: 'Jamie' } )
		).toBeInTheDocument();
		expect( mockApi ).toHaveBeenLastCalledWith(
			expect.objectContaining( {
				path: '/clipisode/v1/replies?topic_id=7&order=desc',
			} )
		);
		expect(
			screen.getByRole( 'checkbox', { name: 'Select reply from Jamie' } )
		).not.toBeChecked();
	} );
} );

describe( 'Media', () => {
	it( 'offers a single upload action in an empty library', async () => {
		render( <MediaList /> );
		expect(
			await screen.findByRole( 'button', { name: 'Upload media' } )
		).toBeEnabled();
		expect( screen.queryByRole( 'combobox' ) ).not.toBeInTheDocument();
	} );

	it( 'distinguishes filtered results from an empty library', async () => {
		const item = {
			id: 4,
			type: 'video',
			label: 'intro',
			url: '/intro.mp4',
			created_at: '2026-03-01',
		};
		mockApi.mockResolvedValueOnce( [ item ] );
		render( <MediaList /> );
		fireEvent.click(
			await screen.findByRole( 'checkbox', { name: 'Select video 4' } )
		);
		expect(
			screen.getByRole( 'link', { name: /Create clipisode/ } )
		).toHaveAttribute(
			'href',
			'admin.php?page=clipisode-clipisodes#/create-clipisode/4'
		);
		fireEvent.change( screen.getByLabelText( 'Media type' ), {
			target: { value: 'photo' },
		} );
		expect(
			await screen.findByRole( 'button', { name: 'Clear filters' } )
		).toBeEnabled();
		expect(
			screen.queryByText( 'Add media to your library' )
		).not.toBeInTheDocument();
	} );
} );

describe( 'Clipisodes', () => {
	it( 'links to both ways to create a clipisode when the library is empty', async () => {
		render( <ClipisodeList /> );
		expect(
			await screen.findByRole( 'link', { name: 'View topics' } )
		).toHaveAttribute( 'href', 'admin.php?page=clipisode' );
		expect(
			screen.getByRole( 'link', { name: 'Choose media' } )
		).toHaveAttribute( 'href', 'admin.php?page=clipisode-media' );
	} );

	it( 'shows saved previews instead of onboarding before the first render', async () => {
		mockApi
			.mockResolvedValueOnce( [] )
			.mockResolvedValueOnce( [
				{ id: 2, name: 'Preview', created_at: '2026-03-01' },
			] );
		render( <ClipisodeList /> );
		expect(
			await screen.findByRole( 'link', { name: 'Edit preview' } )
		).toHaveAttribute(
			'href',
			'admin.php?page=clipisode-clipisodes#/compose/2'
		);
		expect(
			screen.queryByText( 'Create your first clipisode' )
		).not.toBeInTheDocument();
	} );
} );
