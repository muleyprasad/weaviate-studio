import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ReferencesSection } from '../ReferencesSection';
import { ReferenceCell } from '../../DataBrowser/ReferenceCell';
import { postMessageToExtension } from '../../../utils/vscodeApi';

jest.mock('../../../utils/vscodeApi', () => ({ postMessageToExtension: jest.fn() }));

const uuid = '123e4567-e89b-12d3-a456-426614174000';
const schema = [
  { name: 'watched', targetCollections: ['Video'] },
  { name: 'broken', targetCollections: ['Gone'] },
];

const respond = (forUuid: string, references: unknown) =>
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { command: 'referencesLoaded', uuid: forUuid, references },
      })
    );
  });

describe('ReferencesSection', () => {
  beforeEach(() => jest.clearAllMocks());

  it('loads references, ignores other objects and opens a target', () => {
    render(<ReferencesSection uuid={uuid} schema={schema} />);
    expect(postMessageToExtension).toHaveBeenCalledWith({ command: 'getReferences', uuid });

    respond('other', { watched: [{ uuid: 'x', collection: 'Video', label: 'Wrong' }] });
    expect(screen.queryByText('Wrong')).not.toBeInTheDocument();

    respond(uuid, { watched: [{ uuid: 'v1', collection: 'Video', label: 'Bread' }] });
    expect(screen.getByText('Could not load these cross-references')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Bread'));
    expect(postMessageToExtension).toHaveBeenLastCalledWith({
      command: 'openReference',
      collectionName: 'Video',
      uuid: 'v1',
    });
  });

  it('pages long lists', () => {
    render(<ReferencesSection uuid={uuid} schema={[schema[0]]} />);
    const many = Array.from({ length: 25 }, (_, i) => ({
      uuid: `v${i}`,
      collection: 'Video',
      label: `Video ${i}`,
    }));
    respond(uuid, { watched: many });
    expect(screen.queryByText('Video 24')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Show more (5)'));
    expect(screen.getByText('Video 24')).toBeInTheDocument();
  });
});

describe('ReferenceCell', () => {
  it('tells "not loaded" apart from "none"', () => {
    const { rerender } = render(<ReferenceCell />);
    expect(screen.getByText('Open to view')).toBeInTheDocument();
    rerender(<ReferenceCell references={[]} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
