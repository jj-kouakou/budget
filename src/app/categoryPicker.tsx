import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type {
  CategorizedEntryKind,
  Category,
} from '../domain/types';
import { CATEGORY_SIDE_LABELS } from './labels';

export interface CategoryPickerProps {
  idPrefix: 'expense' | 'entry' | 'income';
  kind: CategorizedEntryKind;
  categories: Category[];
  recentCategories: Category[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  errorId?: string;
  error?: string;
}

export function CategoryPicker({
  idPrefix,
  categories,
  recentCategories,
  selectedId,
  onSelect,
  errorId,
  error,
}: CategoryPickerProps) {
  const [expanded, setExpanded] = useState(false);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef(new Map<string, HTMLButtonElement>());

  const byId = new Map(categories.map((category) => [category.id, category]));
  const recent = recentCategories
    .filter((category) => byId.has(category.id))
    .slice(0, 5);
  const selected =
    selectedId === null ? null : (byId.get(selectedId) ?? null);
  const selectedIsRecent =
    selected !== null &&
    recent.some((category) => category.id === selected.id);
  const selectedChip = selected !== null && !selectedIsRecent ? selected : null;
  const shownIds = new Set([
    ...recent.map((category) => category.id),
    ...(selectedChip === null ? [] : [selectedChip.id]),
  ]);
  const hasMore = categories.some((category) => !shownIds.has(category.id));

  useEffect(() => {
    if (!expanded) {
      return;
    }
    const list = listRef.current;
    const target =
      list?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
      list?.querySelector<HTMLButtonElement>('button');
    target?.focus();
  }, [expanded]);

  useEffect(() => {
    if (expanded || pendingFocusId === null) {
      return;
    }
    chipRefs.current.get(pendingFocusId)?.focus();
    setPendingFocusId(null);
  }, [expanded, pendingFocusId]);

  function select(id: string) {
    onSelect(id);
    setExpanded(false);
    setPendingFocusId(id);
  }

  function onListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') {
      return;
    }
    event.preventDefault();
    setExpanded(false);
    triggerRef.current?.focus();
  }

  function chip(category: Category) {
    return (
      <button
        key={category.id}
        type="button"
        data-category-id={category.id}
        ref={(node) => {
          if (node === null) {
            chipRefs.current.delete(category.id);
          } else {
            chipRefs.current.set(category.id, node);
          }
        }}
        aria-pressed={selectedId === category.id}
        aria-label={`${category.name}${
          category.archived ? ' (archived)' : ''
        }, ${CATEGORY_SIDE_LABELS[category.side]} category`}
        className="category-chip"
        onClick={() => select(category.id)}
      >
        {category.name}
        {category.archived ? ' (archived)' : ''}
        <span className="visually-hidden">
          , {CATEGORY_SIDE_LABELS[category.side]} category
        </span>
      </button>
    );
  }

  function option(category: Category) {
    return (
      <button
        key={category.id}
        type="button"
        data-category-id={category.id}
        aria-pressed={selectedId === category.id}
        aria-label={`${category.name}${
          category.archived ? ' (archived)' : ''
        }, ${CATEGORY_SIDE_LABELS[category.side]} category`}
        className="category-option"
        onClick={() => select(category.id)}
      >
        <span>
          {category.name}
          {category.archived ? ' (archived)' : ''}
        </span>
        <span className="category-side">
          {CATEGORY_SIDE_LABELS[category.side]}
        </span>
      </button>
    );
  }

  return (
    <fieldset className="field category-picker" aria-describedby={errorId}>
      <legend>Category</legend>

      {selectedChip ? (
        <div className="category-picker-chips">{chip(selectedChip)}</div>
      ) : null}

      {recent.length > 0 ? (
        <div
          role="group"
          aria-labelledby={`${idPrefix}-category-recent`}
        >
          <h3
            id={`${idPrefix}-category-recent`}
            className="category-picker-heading"
          >
            Recent
          </h3>
          <div className="category-picker-chips">{recent.map(chip)}</div>
        </div>
      ) : null}

      {hasMore || expanded ? (
        <button
          ref={triggerRef}
          type="button"
          className="category-picker-all"
          aria-expanded={expanded}
          aria-controls={`${idPrefix}-category-list`}
          onClick={() => setExpanded((value) => !value)}
        >
          All categories
        </button>
      ) : null}

      {expanded ? (
        <div
          id={`${idPrefix}-category-list`}
          ref={listRef}
          role="group"
          aria-label="All categories"
          className="category-picker-list"
          onKeyDown={onListKeyDown}
        >
          {categories.map(option)}
        </div>
      ) : null}

      {error ? (
        <p id={errorId} className="field-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
