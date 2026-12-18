import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { VectorView } from '../VectorView';
import { copyToClipboard } from '../../../utils/typeRenderers';

jest.mock('../../../utils/typeRenderers', () => ({
  copyToClipboard: jest.fn().mockResolvedValue(true),
}));

describe('VectorView', () => {
  const vector = [0.123456789, 2, 3, 4, 5, 6, 7];

  it('copies the full vector from the button and from the preview', async () => {
    render(<VectorView name="default" vector={vector} />);

    fireEvent.click(screen.getByLabelText('Copy vector default'));
    expect(await screen.findByText('Copied')).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Click to copy the full vector'));
    expect(copyToClipboard).toHaveBeenCalledTimes(2);
    expect(copyToClipboard).toHaveBeenNthCalledWith(1, JSON.stringify(vector));
    expect(copyToClipboard).toHaveBeenNthCalledWith(2, JSON.stringify(vector));
    await screen.findByText('Copied');
  });
});
