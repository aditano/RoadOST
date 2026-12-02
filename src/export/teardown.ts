export type TeardownRecorder = {
  stopAndSave: () => Promise<boolean>;
  discard: () => void;
};

/** Prefer saving the in-progress take when the studio tears down mid-drive. */
export const saveDriveOnTeardown = async (
  recorder: TeardownRecorder
): Promise<boolean> => {
  try {
    return await recorder.stopAndSave();
  } catch {
    recorder.discard();
    return false;
  }
};
