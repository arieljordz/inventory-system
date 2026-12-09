import { useCallback } from "react";
import { useConfirm } from "../components/ConfirmDialog";
import { VerificationCodeEnum } from "../enums/enums";

// One dialog for deletes: explains what goes and asks for the verification code
export const useConfirmDelete = () => {
  const confirm = useConfirm();
  return useCallback(
    (name, message = "This permanently deletes it and cannot be undone.") =>
      confirm({
        title: `Delete ${name}?`,
        message,
        variant: "danger",
        confirmLabel: "Delete",
        requireText: {
          label: "Verification code",
          placeholder: "Enter the code to confirm",
          validate: (v) => (v === VerificationCodeEnum.VERIFICATION_CODE ? null : "That code is not correct."),
        },
      }),
    [confirm]
  );
};
