import { useEffect, useRef, useState, type ComponentProps } from 'react';

import { TextField } from './text-field';

type SavedFieldProps = Omit<ComponentProps<typeof TextField>, 'value' | 'onChangeText' | 'onBlur' | 'error'> & {
  initialValue: string;
  // Saves the text. Returns an error message if it is not valid, or null if it was accepted.
  onSave: (text: string) => string | null;
};

// Text field that saves itself when it loses focus or when the screen closes.
// To show a value that changed elsewhere, the parent passes a key that includes that value.
export function SavedField({ initialValue, onSave, ...rest }: SavedFieldProps) {
  const [text, setText] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const pendingRef = useRef<string | null>(null);
  const onSaveRef = useRef(onSave);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  // Going back with the keyboard open closes the screen without a blur event.
  useEffect(
    () => () => {
      if (pendingRef.current !== null) onSaveRef.current(pendingRef.current);
    },
    [],
  );

  const commit = () => {
    const pending = pendingRef.current;
    if (pending === null) return;
    pendingRef.current = null;
    setError(onSave(pending));
  };

  return (
    <TextField
      {...rest}
      value={text}
      onChangeText={(value) => {
        pendingRef.current = value;
        setText(value);
      }}
      onBlur={commit}
      error={error ?? undefined}
    />
  );
}
