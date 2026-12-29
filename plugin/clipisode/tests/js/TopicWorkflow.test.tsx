import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import TopicList from '../../src/pages/TopicList';
import TopicDetail from '../../src/pages/TopicDetail';

jest.mock( '@wordpress/api-fetch', () => jest.fn() );

const mockApi = jest.mocked( apiFetch );
const topic = {
	id: 7,
	title: 'What made you smile today?',
	created_at: '2026-03-01',
	replies_count: 11,
	links_count: 1,
	clicks: 20,
	status: 'open',
};

beforeEach( () => mockApi.mockReset() );

it( 'starts with the first topic form and only needs a question', async () => {
	const navigate = jest.fn();
	mockApi.mockImplementation( async ( { method, path } ) => {
		if ( method === 'POST' ) {
			return topic;
		}
		if ( path === '/clipisode/v1/hosts' ) {
			return [ { name: 'Lee' }, { name: 'Kai', is_default: true } ];
		}
		if ( path === '/clipisode/v1/themes' ) {
			return [
				{ id: 1, title: 'Minimal' },
				{ id: 2, title: 'Community', is_default: true },
			];
		}
		return [];
	} );
	render( <TopicList navigate={ navigate } /> );

	const title = await screen.findByLabelText( 'Topic title' );
	expect(
		screen.getByRole( 'complementary', { name: 'How Clipisode works' } )
	).toBeInTheDocument();
	fireEvent.change( title, { target: { value: topic.title } } );
	fireEvent.click(
		screen.getByRole( 'button', { name: 'Create topic and get link' } )
	);

	await waitFor( () => expect( navigate ).toHaveBeenCalledWith( '7' ) );
	expect( mockApi ).toHaveBeenCalledWith( {
		path: '/clipisode/v1/topics',
		method: 'POST',
		data: {
			title: topic.title,
			hosted_by: 'Kai',
			invitation_id: '2',
			custom_terms_id: null,
			intro_media_id: null,
			social_image_media_id: null,
		},
	} );
} );

it( 'opens existing topics without the first topic guide', async () => {
	mockApi.mockResolvedValue( [ topic ] );
	const navigate = jest.fn();
	render( <TopicList navigate={ navigate } /> );
	expect(
		await screen.findByRole( 'link', { name: topic.title } )
	).toHaveAttribute( 'href', '#/7' );
	expect( screen.queryByRole( 'complementary' ) ).not.toBeInTheDocument();
	fireEvent.click( screen.getByRole( 'button', { name: 'New topic' } ) );
	expect( navigate ).toHaveBeenCalledWith( 'new' );
} );

it( 'offers a retry without starting onboarding when topics fail to load', async () => {
	mockApi
		.mockRejectedValueOnce( new Error( 'Offline' ) )
		.mockResolvedValueOnce( [ topic ] );
	render( <TopicList navigate={ jest.fn() } /> );

	const retry = await screen.findByRole( 'button', { name: 'Try again' } );
	expect( screen.getByText( 'Couldn’t load your topics.' ) ).toBeVisible();
	expect( screen.queryByLabelText( 'Topic title' ) ).not.toBeInTheDocument();
	expect( mockApi ).toHaveBeenCalledTimes( 1 );

	fireEvent.click( retry );
	expect(
		await screen.findByRole( 'link', { name: topic.title } )
	).toBeVisible();
} );

it( 'reports a failed reply refresh and shows new replies after retrying', async () => {
	const getReplies = jest
		.fn()
		.mockResolvedValueOnce( [] )
		.mockRejectedValueOnce( new Error( 'Couldn’t refresh replies.' ) )
		.mockResolvedValueOnce( [
			{
				id: 1,
				name: 'Jo',
				status: 'unapproved',
				created_at: '2026-03-02',
			},
		] );
	mockApi.mockImplementation( async ( { path } ) => {
		if ( path === '/clipisode/v1/topics/7' ) {
			return { ...topic, outputs: [] };
		}
		return path === '/clipisode/v1/replies?topic_id=7' ? getReplies() : [];
	} );
	render( <TopicDetail id="7" navigate={ jest.fn() } /> );

	fireEvent.click(
		await screen.findByRole( 'button', { name: 'Check for replies' } )
	);
	expect(
		await screen.findByText( 'Couldn’t refresh replies.' )
	).toBeVisible();
	fireEvent.click( screen.getByRole( 'button', { name: 'Try again' } ) );
	expect( await screen.findByRole( 'button', { name: 'Jo' } ) ).toBeVisible();
	expect(
		screen.queryByText( 'Couldn’t refresh replies.' )
	).not.toBeInTheDocument();
} );

it( 'updates the selection on review, including replies beyond the first ten', async () => {
	const replies = Array.from( { length: 11 }, ( _, i ) => ( {
		id: i + 1,
		name: `Guest ${ i + 1 }`,
		media_id: i + 101,
		created_at: '2026-03-02',
		status: i === 0 ? 'approved' : 'unapproved',
	} ) );
	mockApi.mockImplementation( async ( { path, method, data } ) => {
		if ( method === 'PUT' ) {
			const reply = replies.find(
				( item ) => path === `/clipisode/v1/replies/${ item.id }`
			);
			return { ...reply, ...data };
		}
		if ( path === '/clipisode/v1/topics/7' ) {
			return { ...topic, intro_media_id: 80, outputs: [] };
		}
		return path === '/clipisode/v1/replies?topic_id=7' ? replies : [];
	} );
	render( <TopicDetail id="7" navigate={ jest.fn() } /> );

	const studio = 'admin.php?page=clipisode-clipisodes#/create-clipisode/7/';
	fireEvent.click(
		await screen.findByRole( 'button', { name: 'Guest 11' } )
	);
	fireEvent.click( screen.getByRole( 'button', { name: 'Approve' } ) );
	expect(
		await screen.findByRole( 'link', { name: 'Create clipisode (2)' } )
	).toHaveAttribute( 'href', studio + '80,101,111' );

	fireEvent.click( screen.getByRole( 'button', { name: 'Guest 1' } ) );
	fireEvent.click( screen.getByRole( 'button', { name: 'Reject' } ) );
	expect(
		await screen.findByRole( 'link', { name: 'Create clipisode (1)' } )
	).toHaveAttribute( 'href', studio + '80,111' );
	fireEvent.click( screen.getByLabelText( 'Include Guest 11 in clipisode' ) );
	expect(
		screen.queryByRole( 'link', { name: /Create clipisode/ } )
	).not.toBeInTheDocument();
} );
