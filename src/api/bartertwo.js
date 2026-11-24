import useSWR from 'swr';
import { useMemo } from 'react';
import queryString from 'query-string';

import axios, { fetcher, endpoints } from 'src/utils/axios';

// ----------------------------------------------------------------------

export function useGetBarterTwo(page = 1, search = '') {
  const URL = endpoints.bartertwo.list;

  const queryObject = { page };

  // Пустой поиск на бэкенд не отправляем — фильтр не применяется.
  if (search) {
    queryObject.search = search;
  }

  const query = queryString.stringify(queryObject);

  // keepPreviousData: пока грузится новая страница, остаются старые строки и count.
  const { data, isLoading, error, isValidating } = useSWR(`${URL}?${query}`, fetcher, {
    keepPreviousData: true,
  });

  const memoizedValue = useMemo(
    () => ({
      bartertwos: data?.option?.length ? data?.option : [],
      count: Number(data?.count) || 0,
      bartertwoLoading: isLoading,
      bartertwoError: error,
      bartertwoValidating: isValidating,
      bartertwoEmpty: !isLoading && !data?.option?.length,
    }),
    [data?.option, data?.count, isLoading, error, isValidating]
  );

  return memoizedValue;
}

// Excel по «Бартер 2». Бэкенд формирует файл (с учётом поиска) и отдаёт { download_link }.
export async function exportBarterTwoExcel(search = '') {
  const res = await axios.get(endpoints.bartertwo.excel, {
    params: search ? { search } : {},
  });

  return res.data?.download_link;
}
