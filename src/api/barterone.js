import useSWR from 'swr';
import queryString from 'query-string';
import { useMemo, useCallback } from 'react';

import axios, { fetcher, endpoints } from 'src/utils/axios';

// ----------------------------------------------------------------------

export function useGetBarterOne(page = 1, search = '') {
  const URL = endpoints.barterone.list;
  const RESALE_URL = endpoints.barterone.addResale;

  const queryObject = { page };

  // Пустой поиск на бэкенд не отправляем — фильтр не применяется.
  if (search) {
    queryObject.search = search;
  }

  const query = queryString.stringify(queryObject);

  // keepPreviousData: пока грузится новая страница, остаются старые строки и count —
  // пагинация не обнуляется и таблица не «моргает» пустым состоянием.
  const { data, isLoading, error, mutate, isValidating } = useSWR(`${URL}?${query}`, fetcher, {
    keepPreviousData: true,
  });

  const addResale = useCallback(
    async (payload, onSuccess, onError) => {
      try {
        await axios.post(RESALE_URL, payload);
        mutate(`${URL}?${query}`);
        onSuccess?.();
      } catch (e) {
        onError?.(e);
      }
    },
    [RESALE_URL, URL, mutate, query]
  );

  const memoizedValue = useMemo(
    () => ({
      barterones: data?.option?.length ? data?.option : [],
      count: Number(data?.count) || 0,
      barteroneLoading: isLoading,
      barteroneError: error,
      barteroneValidating: isValidating,
      barteroneEmpty: !isLoading && !data?.option?.length,
      addResale,
    }),
    [data?.option, data?.count, isLoading, error, isValidating, addResale]
  );

  return memoizedValue;
}

// Excel по «Бартер 1». Бэкенд формирует файл (с учётом поиска) и отдаёт { download_link }.
export async function exportBarterOneExcel(search = '') {
  const res = await axios.get(endpoints.barterone.excel, {
    params: search ? { search } : {},
  });

  return res.data?.download_link;
}
