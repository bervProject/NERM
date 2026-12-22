import React from 'react';
import { Button, Modal, ModalBody, ModalFooter, ModalHeader } from 'reactstrap';

// Confirmation dialog for deleting a note. reactstrap's Modal traps keyboard focus
// while open and closes on Escape.
export function DeleteModal({ note, isOpen, busy = false, onConfirm, onCancel }) {
  const title = note ? note.title : '';

  return (
    <Modal isOpen={isOpen} toggle={busy ? undefined : onCancel} centered>
      <ModalHeader toggle={busy ? undefined : onCancel}>Delete note</ModalHeader>
      <ModalBody>
        Are you sure you want to delete <strong>{title}</strong>? This cannot be undone.
      </ModalBody>
      <ModalFooter>
        <Button color="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button color="danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Deleting…' : 'Delete'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

export default DeleteModal;
