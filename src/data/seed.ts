import type { SuggestedCategory } from '../domain/types';

export const SUGGESTED_CATEGORIES: readonly SuggestedCategory[] = [
  { id: 'cat_groceries', name: 'Groceries', side: 'expense' },
  { id: 'cat_eating_out', name: 'Eating out', side: 'expense' },
  { id: 'cat_transport', name: 'Transport', side: 'expense' },
  { id: 'cat_housing', name: 'Housing', side: 'expense' },
  { id: 'cat_bills', name: 'Bills', side: 'expense' },
  { id: 'cat_shopping', name: 'Shopping', side: 'expense' },
  { id: 'cat_health', name: 'Health', side: 'expense' },
  { id: 'cat_fun', name: 'Fun', side: 'expense' },
  { id: 'cat_other', name: 'Other', side: 'expense' },
  { id: 'cat_income_salary', name: 'Salary', side: 'income' },
  { id: 'cat_income_freelance', name: 'Freelance', side: 'income' },
  { id: 'cat_income_gifts', name: 'Gifts', side: 'income' },
  { id: 'cat_income_other', name: 'Other income', side: 'income' },
];
