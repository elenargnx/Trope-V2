.detail-panel,
.detail-content,
.book-edit-section {
  max-width: 100%;
  overflow-x: hidden;
  box-sizing: border-box;
}

.detail-panel *,
.book-edit-section * {
  box-sizing: border-box;
}

.session-row-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.65rem;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
  width: 100%;
  min-width: 0;
}

.session-row-top {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  width: 100%;
  min-width: 0;
}

.session-row-dates {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  width: 100%;
  min-width: 0;
}

.session-row-card select,
.session-row-card input {
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

@media (max-width: 480px) {
  .session-row-dates {
    grid-template-columns: 1fr;
  }
}
