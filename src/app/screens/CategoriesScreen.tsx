import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { monthOf, todayLocalDate } from '../../domain/calendar';
import { isCategorySide, sideOffers } from '../../domain/categories';
import { formatAmountInput, parseAmount } from '../../domain/money';
import type {
  CategorizedEntryKind,
  Category,
  CategorySide,
} from '../../domain/types';
import type {
  CategoryInput,
  CategoryUsage,
  Ledger,
  LedgerErrorCode,
} from '../../data/ledger';
import { LedgerError } from '../../data/ledger';
import { ChoiceGroup } from '../choiceGroup';
import {
  CATEGORY_SIDE_LABELS,
  CATEGORY_SIDE_OPTIONS,
} from '../labels';
import { navigate } from '../navigation';

function categoryErrorMessage(
  code: LedgerErrorCode,
  existingCategoryName?: string,
  existingCategorySide?: CategorySide,
): string {
  switch (code) {
    case 'invalid-name':
      return 'Enter a category name of 60 characters or fewer.';
    case 'invalid-category-side':
      return 'Choose Expenses, Income, or Both.';
    case 'duplicate-category-name': {
      const name = existingCategoryName ?? '';
      if (existingCategorySide === 'both') {
        return `A category named “${name}” already exists for both expenses and income.`;
      }
      if (existingCategorySide === 'income') {
        return `A category named “${name}” already exists for Income.`;
      }
      return `A category named “${name}” already exists for Expenses.`;
    }
    case 'unknown-category':
      return 'That category no longer exists.';
    case 'invalid-category-target':
      return 'Enter a positive monthly target.';
    case 'category-target-not-allowed':
      return 'Only categories available for expenses can have a monthly target.';
    default:
      return 'Could not save the category. Try again.';
  }
}

function parseTargetInput(
  value: string,
  exponent: number,
): { ok: true; value: number | null } | { ok: false } {
  const trimmed = value.trim();
  if (trimmed === '') {
    return { ok: true, value: null };
  }
  const amount = parseAmount(trimmed, exponent);
  if (amount === null || amount <= 0) {
    return { ok: false };
  }
  return { ok: true, value: amount };
}

function resolveTargetField(
  side: CategorySide,
  value: string,
  exponent: number,
): { ok: true; value: number | null | undefined } | { ok: false } {
  if (!sideOffers(side, 'expense')) {
    return { ok: true, value: undefined };
  }
  return parseTargetInput(value, exponent);
}

function removedUsedSide(
  current: CategorySide,
  next: CategorySide,
  usage: CategoryUsage,
): CategorizedEntryKind | null {
  if (
    sideOffers(current, 'expense') &&
    !sideOffers(next, 'expense') &&
    usage.expenseEntries > 0
  ) {
    return 'expense';
  }
  if (
    sideOffers(current, 'income') &&
    !sideOffers(next, 'income') &&
    usage.incomeEntries > 0
  ) {
    return 'income';
  }
  return null;
}

function warningCopy(warning: {
  name: string;
  usage: CategoryUsage;
  removedKind: CategorizedEntryKind;
}): string {
  const count =
    warning.removedKind === 'expense'
      ? warning.usage.expenseEntries
      : warning.usage.incomeEntries;
  const entryWord = count === 1 ? 'entry' : 'entries';
  const keeps =
    count === 1
      ? 'It keeps its category and stays'
      : 'They keep their category and stay';
  return `“${warning.name}” has ${count} ${warning.removedKind} ${entryWord}. ${keeps} in your list and report, but “${warning.name}” will no longer be offered for new ${warning.removedKind === 'expense' ? 'expenses' : 'income'}.`;
}

function sideActionName(side: CategorySide): string {
  return side === 'both' ? 'both' : side;
}

interface CategoryWarning {
  id: string;
  name: string;
  input: CategoryInput;
  usage: CategoryUsage;
  removedKind: CategorizedEntryKind;
}

function CategoryEditPanel({
  category,
  editName,
  editSide,
  editTarget,
  savingEdit,
  warning,
  onNameChange,
  onSideChange,
  onTargetChange,
  onSave,
  onCancel,
  onCancelWarning,
  onConfirmWarning,
  saveRef,
  cancelWarningRef,
}: {
  category: Category;
  editName: string;
  editSide: CategorySide;
  editTarget: string;
  savingEdit: boolean;
  warning: CategoryWarning | null;
  onNameChange: (value: string) => void;
  onSideChange: (side: CategorySide) => void;
  onTargetChange: (value: string) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  onCancelWarning: () => void;
  onConfirmWarning: () => void;
  saveRef: RefObject<HTMLButtonElement | null>;
  cancelWarningRef: RefObject<HTMLButtonElement | null>;
}) {
  if (warning !== null && warning.id === category.id) {
    return (
      <div
        role="group"
        aria-label="Confirm category side change"
        className="category-warning"
      >
        <p>{warningCopy(warning)}</p>
        <div className="actions">
          <button type="button" ref={cancelWarningRef} onClick={onCancelWarning}>
            Cancel
          </button>
          <button type="button" onClick={onConfirmWarning}>
            Save anyway
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSave}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onCancel();
        }
      }}
    >
      <input
        aria-label={`Rename ${category.name}`}
        value={editName}
        maxLength={60}
        onChange={(event) => onNameChange(event.target.value)}
      />
      <ChoiceGroup
        legend="Available for"
        options={CATEGORY_SIDE_OPTIONS}
        selectedId={editSide}
        onSelect={(id) => {
          if (isCategorySide(id)) {
            onSideChange(id);
          }
        }}
      />
      {sideOffers(editSide, 'expense') ? (
        <div className="field">
          <label htmlFor={`edit-category-target-${category.id}`}>
            Monthly target (optional)
          </label>
          <input
            id={`edit-category-target-${category.id}`}
            aria-label={`Monthly target (optional) for ${category.name}`}
            inputMode="decimal"
            autoComplete="off"
            value={editTarget}
            onChange={(event) => onTargetChange(event.target.value)}
          />
        </div>
      ) : null}
      <div className="actions">
        <button type="submit" ref={saveRef} disabled={savingEdit}>
          Save
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function CategoriesScreen({ ledger }: { ledger: Ledger }) {
  const categories = useLiveQuery(() => ledger.listCategories(), [ledger]);
  const settings = useLiveQuery(() => ledger.getSettings(), [ledger]);
  const missing = useLiveQuery(
    () => ledger.listMissingSuggestedCategories(),
    [ledger],
  );

  const [addName, setAddName] = useState('');
  const [addSide, setAddSide] = useState<CategorySide>('expense');
  const [addTarget, setAddTarget] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addStatus, setAddStatus] = useState<string | null>(null);
  const addNameRef = useRef<HTMLInputElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editName, setEditName] = useState('');
  const [editSide, setEditSide] = useState<CategorySide>('expense');
  const [editTarget, setEditTarget] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [warning, setWarning] = useState<CategoryWarning | null>(null);
  const editSaveRef = useRef<HTMLButtonElement>(null);
  const warningCancelRef = useRef<HTMLButtonElement>(null);

  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [focusEditSave, setFocusEditSave] = useState(false);

  useEffect(() => {
    if (warning !== null) {
      warningCancelRef.current?.focus();
    }
  }, [warning]);

  useEffect(() => {
    if (focusEditSave && editingId !== null && warning === null) {
      editSaveRef.current?.focus();
      setFocusEditSave(false);
    }
  }, [focusEditSave, editingId, warning]);

  if (categories === undefined || settings === undefined) {
    return <p>Loading…</p>;
  }

  const loadedCategories = categories;
  const currencyExponent = settings.currencyExponent;

  function startEdit(category: Category) {
    setEditingId(category.id);
    setEditingName(category.name);
    setEditName(category.name);
    setEditSide(category.side);
    setEditTarget(
      category.monthlyTargetMinor === undefined
        ? ''
        : formatAmountInput(
            category.monthlyTargetMinor,
            currencyExponent,
          ),
    );
    setEditError(null);
    setWarning(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTarget('');
    setEditError(null);
    setWarning(null);
  }

  function startAddFor(side: CategorySide) {
    setAddSide(side);
    setAddError(null);
    addNameRef.current?.focus();
  }

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding) {
      return;
    }
    setAdding(true);
    setAddError(null);
    const target = resolveTargetField(addSide, addTarget, currencyExponent);
    if (!target.ok) {
      setAddError('Enter a positive monthly target.');
      setAdding(false);
      return;
    }
    const input: CategoryInput = { name: addName, side: addSide };
    if (target.value !== undefined) {
      input.monthlyTargetMinor = target.value;
    }
    try {
      await ledger.addCategory(input);
      setAddName('');
      setAddTarget('');
      addNameRef.current?.focus();
    } catch (error) {
      if (error instanceof LedgerError) {
        setAddError(
          categoryErrorMessage(
            error.code,
            error.existingCategoryName,
            error.existingCategorySide,
          ),
        );
      } else {
        setAddError('Could not save the category. Try again.');
      }
    } finally {
      setAdding(false);
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editingId === null || savingEdit) {
      return;
    }
    setSavingEdit(true);
    setEditError(null);
    try {
      const target = resolveTargetField(
        editSide,
        editTarget,
        currencyExponent,
      );
      if (!target.ok) {
        setEditError('Enter a positive monthly target.');
        return;
      }
      const input: CategoryInput = { name: editName, side: editSide };
      if (target.value !== undefined) {
        input.monthlyTargetMinor = target.value;
      }
      const usage = await ledger.categoryUsage(editingId);
      const current = loadedCategories.find(
        (category) => category.id === editingId,
      );
      if (current === undefined) {
        setEditError('That category no longer exists.');
        return;
      }
      const removedKind = removedUsedSide(
        current.side,
        editSide,
        usage,
      );
      if (removedKind === null) {
        await ledger.updateCategory(editingId, input);
        setEditingId(null);
        setEditTarget('');
      } else {
        setWarning({
          id: editingId,
          name: current.name,
          input,
          usage,
          removedKind,
        });
      }
    } catch (error) {
      if (error instanceof LedgerError) {
        setEditError(
          categoryErrorMessage(
            error.code,
            error.existingCategoryName,
            error.existingCategorySide,
          ),
        );
      } else {
        setEditError('Could not save the category. Try again.');
      }
    } finally {
      setSavingEdit(false);
    }
  }

  function cancelWarning() {
    setWarning(null);
    setFocusEditSave(true);
  }

  async function confirmWarning() {
    if (warning === null) {
      return;
    }
    try {
      await ledger.updateCategory(warning.id, warning.input);
      setWarning(null);
      setEditingId(null);
      setEditTarget('');
    } catch (error) {
      setWarning(null);
      if (error instanceof LedgerError) {
        setEditError(
          categoryErrorMessage(
            error.code,
            error.existingCategoryName,
            error.existingCategorySide,
          ),
        );
      } else {
        setEditError('Could not save the category. Try again.');
      }
    }
  }

  async function toggleArchived(id: string, archived: boolean) {
    if (archivingId !== null) {
      return;
    }
    setArchivingId(id);
    setArchiveError(null);
    try {
      await ledger.setCategoryArchived(id, archived);
    } catch (error) {
      if (error instanceof LedgerError) {
        setArchiveError(
          categoryErrorMessage(
            error.code,
            error.existingCategoryName,
            error.existingCategorySide,
          ),
        );
      } else {
        setArchiveError('Could not save the category. Try again.');
      }
    } finally {
      setArchivingId(null);
    }
  }

  async function addSuggested() {
    if (suggesting) {
      return;
    }
    setSuggesting(true);
    setAddStatus(null);
    try {
      const added = await ledger.addSuggestedCategories();
      setAddStatus(
        added.length === 0
          ? 'No suggested categories to add.'
          : `Added ${added.length} suggested ${
              added.length === 1 ? 'category' : 'categories'
            }.`,
      );
    } catch {
      setAddStatus('Could not add suggested categories. Try again.');
    } finally {
      setSuggesting(false);
    }
  }

  const active = categories.filter((category) => !category.archived);
  const archived = categories.filter((category) => category.archived);
  const groups: {
    key: string;
    title: string;
    side: CategorySide;
    rows: Category[];
  }[] = [
    {
      key: 'expense',
      title: 'Expenses',
      side: 'expense',
      rows: active.filter((category) => category.side === 'expense'),
    },
    {
      key: 'income',
      title: 'Income',
      side: 'income',
      rows: active.filter((category) => category.side === 'income'),
    },
    {
      key: 'both',
      title: 'Both',
      side: 'both',
      rows: active.filter((category) => category.side === 'both'),
    },
  ];
  const editingMissing =
    editingId !== null &&
    !categories.some((category) => category.id === editingId);

  return (
    <section>
      <h1>Categories</h1>

      {editError ? (
        <p role="alert" className="form-error">
          {editError}
        </p>
      ) : null}

      {archiveError ? (
        <p role="alert" className="form-error">
          {archiveError}
        </p>
      ) : null}

      {editingMissing ? (
        <form
          onSubmit={saveEdit}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              cancelEdit();
            }
          }}
        >
          <div className="field">
            <label htmlFor="stale-category-rename">
              Rename {editingName}
            </label>
            <input
              id="stale-category-rename"
              value={editName}
              maxLength={60}
              onChange={(event) => {
                setEditName(event.target.value);
                setEditError(null);
              }}
            />
          </div>
          <div className="actions">
            <button type="submit" disabled={savingEdit}>
              Save
            </button>
            <button type="button" onClick={cancelEdit}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {groups.map((group) => (
        <section
          key={group.key}
          aria-labelledby={`category-group-${group.key}`}
        >
          <div className="category-group-header">
            <h2 id={`category-group-${group.key}`}>{group.title}</h2>
            <button
              type="button"
              className="category-group-add"
              aria-label={`Add ${sideActionName(group.side)} category`}
              onClick={() => startAddFor(group.side)}
            >
              Add
            </button>
          </div>
          <ul
            className="category-manager-list"
            aria-labelledby={`category-group-${group.key}`}
          >
            {group.rows.map((category) => (
              <li key={category.id}>
                {editingId === category.id ? (
                  <CategoryEditPanel
                    category={category}
                    editName={editName}
                    editSide={editSide}
                    editTarget={editTarget}
                    savingEdit={savingEdit}
                    warning={warning}
                    onNameChange={(value) => {
                      setEditName(value);
                      setEditError(null);
                    }}
                    onSideChange={(side) => {
                      setEditSide(side);
                      setEditError(null);
                    }}
                    onTargetChange={(value) => {
                      setEditTarget(value);
                      setEditError(null);
                    }}
                    onSave={saveEdit}
                    onCancel={cancelEdit}
                    onCancelWarning={cancelWarning}
                    onConfirmWarning={confirmWarning}
                    saveRef={editSaveRef}
                    cancelWarningRef={warningCancelRef}
                  />
                ) : (
                  <>
                    <span className="category-name">{category.name}</span>
                    {category.archived ? (
                      <>
                        <span className="category-state">Archived</span>
                        <span className="category-side">
                          {CATEGORY_SIDE_LABELS[category.side]}
                        </span>
                      </>
                    ) : (
                      <span className="visually-hidden">
                        {CATEGORY_SIDE_LABELS[category.side]} category
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => startEdit(category)}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      disabled={archivingId === category.id}
                      onClick={() =>
                        toggleArchived(category.id, !category.archived)
                      }
                    >
                      {category.archived ? 'Unarchive' : 'Archive'}
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {archived.length > 0 ? (
        <section aria-labelledby="category-group-archived">
          <div className="category-group-header">
            <h2 id="category-group-archived">Archived</h2>
          </div>
          <ul
            className="category-manager-list"
            aria-labelledby="category-group-archived"
          >
            {archived.map((category) => (
              <li key={category.id}>
                {editingId === category.id ? (
                  <CategoryEditPanel
                    category={category}
                    editName={editName}
                    editSide={editSide}
                    editTarget={editTarget}
                    savingEdit={savingEdit}
                    warning={warning}
                    onNameChange={(value) => {
                      setEditName(value);
                      setEditError(null);
                    }}
                    onSideChange={(side) => {
                      setEditSide(side);
                      setEditError(null);
                    }}
                    onTargetChange={(value) => {
                      setEditTarget(value);
                      setEditError(null);
                    }}
                    onSave={saveEdit}
                    onCancel={cancelEdit}
                    onCancelWarning={cancelWarning}
                    onConfirmWarning={confirmWarning}
                    saveRef={editSaveRef}
                    cancelWarningRef={warningCancelRef}
                  />
                ) : (
                  <>
                    <span className="category-name">{category.name}</span>
                    <span className="category-state">Archived</span>
                    <span className="category-side">
                      {CATEGORY_SIDE_LABELS[category.side]}
                    </span>
                    <button
                      type="button"
                      onClick={() => startEdit(category)}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      disabled={archivingId === category.id}
                      onClick={() => toggleArchived(category.id, false)}
                    >
                      Unarchive
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {missing !== undefined && missing.length > 0 ? (
        <div className="suggested-categories">
          <button
            type="button"
            disabled={suggesting}
            onClick={addSuggested}
          >
            Add suggested categories ({missing.length})
          </button>
        </div>
      ) : null}

      {addStatus ? <p role="status">{addStatus}</p> : null}

      <form onSubmit={addCategory}>
        <div className="field">
          <label htmlFor="category-name">Category name</label>
          <input
            id="category-name"
            ref={addNameRef}
            value={addName}
            maxLength={60}
            onChange={(event) => {
              setAddName(event.target.value);
              setAddError(null);
            }}
          />
        </div>
        <ChoiceGroup
          legend="Available for"
          options={CATEGORY_SIDE_OPTIONS}
          selectedId={addSide}
          onSelect={(id) => {
            if (isCategorySide(id)) {
              setAddSide(id);
              setAddError(null);
            }
          }}
        />
        {sideOffers(addSide, 'expense') ? (
          <div className="field">
            <label htmlFor="category-target">Monthly target (optional)</label>
            <input
              id="category-target"
              inputMode="decimal"
              autoComplete="off"
              value={addTarget}
              onChange={(event) => {
                setAddTarget(event.target.value);
                setAddError(null);
              }}
            />
          </div>
        ) : null}
        {addError ? (
          <p role="alert" className="form-error">
            {addError}
          </p>
        ) : null}
        <button type="submit" className="button-primary" disabled={adding}>
          Add category
        </button>
      </form>

      <div className="actions">
        <button
          type="button"
          onClick={() =>
            navigate({
              name: 'home',
              month: monthOf(todayLocalDate()),
            })
          }
        >
          Back
        </button>
      </div>
    </section>
  );
}
