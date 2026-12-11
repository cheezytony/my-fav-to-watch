import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { TextInput } from 'react-native';
import * as Yup from 'yup';
import { Form, FormField, FormStatus, SubmitButton, TextInputField } from '..';

const SCHEMA = Yup.object({
  name: Yup.string().trim().required('Tell us your name.'),
  city: Yup.string().trim().required('Add a city.'),
});

type Values = Yup.InferType<typeof SCHEMA>;

type ProbeProps = {
  inputRef?: (target: { focus: () => void } | null) => void;
  onSubmitEditing?: () => void;
  accessibilityLabel?: string;
  focus: () => void;
};

/** A stand-in input that hands FormField a focus spy, so the focus chain can be checked. */
const ProbeInput = ({ inputRef, onSubmitEditing, accessibilityLabel, focus }: ProbeProps): ReactElement => (
  <TextInput accessibilityLabel={accessibilityLabel} ref={() => inputRef?.({ focus })} onSubmitEditing={onSubmitEditing} />
);

describe('Form', () => {
  it('shows field errors and does not submit when values are missing', async () => {
    const onSubmit = jest.fn();

    await render(
      <Form<Values> initialValues={{ name: '', city: '' }} validationSchema={SCHEMA} onSubmit={onSubmit}>
        <FormField name="name" label="Your name" input={<TextInputField />} />
        <FormField name="city" label="City" input={<TextInputField />} />
        <SubmitButton label="Save" />
      </Form>,
    );

    await fireEvent.press(screen.getByText('Save'));

    expect(await screen.findByText('Tell us your name.')).toBeTruthy();
    expect(screen.getByText('Add a city.')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid values and shows the API error summary it is given', async () => {
    const onSubmit = jest.fn((_: Values, helpers: { setStatus: (status: unknown) => void }) => {
      helpers.setStatus({ error: 'That handle is taken.' });
    });

    await render(
      <Form<Values> initialValues={{ name: '', city: '' }} validationSchema={SCHEMA} onSubmit={onSubmit}>
        <FormField name="name" label="Your name" input={<TextInputField />} />
        <FormField name="city" label="City" input={<TextInputField />} />
        <FormStatus />
        <SubmitButton label="Save" />
      </Form>,
    );

    await fireEvent.changeText(screen.getByLabelText('Your name'), 'Ada');
    await fireEvent.changeText(screen.getByLabelText('City'), 'Lagos');
    await fireEvent.press(screen.getByText('Save'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual({ name: 'Ada', city: 'Lagos' });
    expect(await screen.findByText('That handle is taken.')).toBeTruthy();
  });

  it('moves focus to the next field on enter and never submits from the last one', async () => {
    const onSubmit = jest.fn();
    const focusCity = jest.fn();

    await render(
      <Form<Values> initialValues={{ name: '', city: '' }} validationSchema={SCHEMA} onSubmit={onSubmit}>
        <FormField name="name" label="Your name" input={<ProbeInput focus={jest.fn()} />} />
        <FormField name="city" label="City" input={<ProbeInput focus={focusCity} />} />
        <SubmitButton label="Save" />
      </Form>,
    );

    await fireEvent(screen.getByLabelText('Your name'), 'submitEditing');

    expect(focusCity).toHaveBeenCalledTimes(1);

    await fireEvent(screen.getByLabelText('City'), 'submitEditing');

    expect(onSubmit).not.toHaveBeenCalled();
  });
});
