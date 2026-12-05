import { configureStore } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import { dogApi } from '../api/dogApi';
import { breedsReducer } from './breedsSlice';
import { filtersReducer } from './filtersSlice';

export const store = configureStore({
  reducer: {
    breeds: breedsReducer,
    filters: filtersReducer,
    [dogApi.reducerPath]: dogApi.reducer,
  },
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: false,
      immutableCheck: false,
    }).concat(dogApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
