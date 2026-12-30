import { Directory } from 'expo-file-system';

import { pathInPhone, saveToPhone } from './export-file';

jest.mock('expo-file-system', () => ({ Directory: { pickDirectoryAsync: jest.fn() } }));

const FOLDER = 'content://com.android.externalstorage.documents/tree/primary%3ADocuments%2FLector';
const pick = Directory.pickDirectoryAsync as jest.Mock;

function folderWith(write: () => Promise<void>) {
  const file = { uri: `${FOLDER}/document/primary%3ADocuments%2FLector%2Fa%20(1).json`, write: jest.fn(write), delete: jest.fn() };
  const createFile = jest.fn(() => file);
  pick.mockResolvedValue({ createFile });
  return { file, createFile };
}

it('reads the path of a file in the storage of the phone', () => {
  expect(pathInPhone(`${FOLDER}/document/primary%3ADocuments%2FLector%2Fa%20(1).json`)).toBe('Documents/Lector/a (1).json');
  expect(pathInPhone('content://com.android.externalstorage.documents/tree/1A2B-3C4D%3A/document/1A2B-3C4D%3Aa.json')).toBe('a.json');
  expect(pathInPhone('content://com.example.cloud/tree/12/document/34')).toBeNull();
});

describe('saveToPhone', () => {
  it('writes the file in the chosen folder and says where it is', async () => {
    const { file, createFile } = folderWith(async () => {});
    expect(await saveToPhone('{}')).toBe('Documents/Lector/a (1).json');
    expect(createFile).toHaveBeenCalledWith(expect.stringMatching(/^lector-collection-\d{4}-\d\d-\d\d\.json$/), 'application/json');
    expect(file.write).toHaveBeenCalledWith('{}');
    expect(file.delete).not.toHaveBeenCalled();
  });

  it('does nothing if the user cancels, and reports any other error', async () => {
    // The code of the error is different in the APK.
    const canceled = new Error("Call to function 'FileSystem.pickDirectoryAsync' has been rejected.\n→ Caused by: The file picker was cancelled by the user");
    pick.mockRejectedValue(Object.assign(canceled, { code: 'ERR_A' }));
    expect(await saveToPhone('{}')).toBeNull();
    pick.mockRejectedValue(new Error('No activity'));
    await expect(saveToPhone('{}')).rejects.toThrow('No activity');
  });

  it('does not leave an incomplete backup', async () => {
    const { file } = folderWith(() => Promise.reject(new Error('No space left')));
    await expect(saveToPhone('{}')).rejects.toThrow('No space left');
    expect(file.delete).toHaveBeenCalled();
  });
});
