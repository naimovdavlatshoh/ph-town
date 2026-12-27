import { saveAs } from 'file-saver';
import { useSearchParams } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';

import Tab from '@mui/material/Tab';
import Card from '@mui/material/Card';
import Tabs from '@mui/material/Tabs';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TextField from '@mui/material/TextField';
import Container from '@mui/material/Container';
import TableBody from '@mui/material/TableBody';
import IconButton from '@mui/material/IconButton';
import LoadingButton from '@mui/lab/LoadingButton';
import { alpha, useTheme } from '@mui/material/styles';
import InputAdornment from '@mui/material/InputAdornment';
import LinearProgress from '@mui/material/LinearProgress';
import TableContainer from '@mui/material/TableContainer';

import { paths } from 'src/routes/paths';

import { useDebounce } from 'src/hooks/use-debounce';

import { pinnedColumns } from 'src/theme/css';
import { useAuthContext } from 'src/auth/hooks';
import { useGetBarterOne, exportBarterOneExcel } from 'src/api/barterone';
import { useGetBarterTwo, exportBarterTwoExcel } from 'src/api/bartertwo';

import Label from 'src/components/label';
import Iconify from 'src/components/iconify';
import Scrollbar from 'src/components/scrollbar';
import { useSnackbar } from 'src/components/snackbar';
import { useSettingsContext } from 'src/components/settings';
import CustomBreadcrumbs from 'src/components/custom-breadcrumbs';
import { TableNoData, TableHeadCustom, TablePaginationCustom } from 'src/components/table';

import BarterOneTableRow from '../barterone-table-row';
import BarterTwoTableRow from '../bartertwo-table-row';

// ----------------------------------------------------------------------

// Размер страницы на бэкенде (barterone/list, bartertwo/list).
const ROWS_PER_PAGE = 30;

const TABLE_HEAD_ONE = [
  { id: 'contract_number', label: 'Контракт' },
  { id: 'client', label: 'Клиент' },
  { id: 'barter_object_name', label: 'Тип бартера' },
  { id: 'barter_comments', label: 'Комментарий' },
  { id: 'appraised_value', label: 'Сумма оценки', align: 'right' },
  { id: 'resale_value', label: 'Сумма продажи', align: 'right' },
  { id: 'resale_date', label: 'Дата продажи' },
  { id: 'profit_amount', label: 'Разница', align: 'right' },
  { id: 'profit_status', label: 'Статус' },
  { id: 'created_at', label: 'Создано' },
  { id: 'actions', label: '', align: 'right' },
];

const TABLE_HEAD_TWO = [
  { id: 'contract_number', label: 'Контракт' },
  { id: 'client', label: 'Клиент' },
  { id: 'supplier_name', label: 'Поставщик' },
  { id: 'percent_apartment', label: '% Квартиры' },
  { id: 'percent_supplier', label: '% Поставщика' },
  { id: 'barter_comments', label: 'Комментарий' },
  { id: 'created_at', label: 'Создано' },
  { id: 'actions', label: '', align: 'right' },
];

// ----------------------------------------------------------------------

export default function BarterListView() {
  const settings = useSettingsContext();
  const theme = useTheme();
  const { user } = useAuthContext();
  const { enqueueSnackbar } = useSnackbar();

  // Вкладка, страница и поиск живут в URL (?tab=2&page=3&search=...): при возврате
  // со страницы контракта (кнопка «Назад») открывается та же вкладка и страница.
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') === '2' ? 1 : 0;
  const page = Math.max(Number(searchParams.get('page')) || 1, 1) - 1; // 0-based для MUI
  const searchQuery = searchParams.get('search') || '';

  const [search, setSearch] = useState(searchQuery);
  const [loadingExcel, setLoadingExcel] = useState(false);

  const debouncedSearch = useDebounce(search);

  const updateParams = useCallback(
    (changes) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(changes).forEach(([key, value]) => {
            if (value === null || value === '') {
              next.delete(key);
            } else {
              next.set(key, String(value));
            }
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  // Поле ввода следует за URL (например, после «Назад» в браузере).
  useEffect(() => {
    setSearch(searchQuery);
  }, [searchQuery]);

  // Новый поисковый запрос → в URL и на первую страницу.
  useEffect(() => {
    const value = debouncedSearch.trim();
    if (value !== searchQuery) {
      updateParams({ search: value, page: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Активная вкладка получает текущую страницу, неактивная — первую (ради счётчика во вкладке).
  const {
    barterones,
    count: countOne,
    barteroneEmpty,
    barteroneValidating,
    addResale,
  } = useGetBarterOne(activeTab === 0 ? page + 1 : 1, searchQuery);

  const {
    bartertwos,
    count: countTwo,
    bartertwoEmpty,
    bartertwoValidating,
  } = useGetBarterTwo(activeTab === 1 ? page + 1 : 1, searchQuery);

  const count = activeTab === 0 ? countOne : countTwo;
  const isValidating = activeTab === 0 ? barteroneValidating : bartertwoValidating;

  // Страница из URL может оказаться за пределами (данные удалились, ссылку открыли позже) —
  // переходим на последнюю существующую, иначе MUI показывает пустую таблицу.
  useEffect(() => {
    if (isValidating || !count) return;
    const lastPage = Math.ceil(count / ROWS_PER_PAGE) - 1;
    if (page > lastPage) {
      updateParams({ page: lastPage > 0 ? lastPage + 1 : null });
    }
  }, [count, page, isValidating, updateParams]);

  const handleChangeTab = useCallback(
    (_, newValue) => {
      updateParams({ tab: newValue === 1 ? 2 : null, page: null });
    },
    [updateParams]
  );

  const handleChangePage = useCallback(
    (_, nextPage) => {
      updateParams({ page: nextPage > 0 ? nextPage + 1 : null });
    },
    [updateParams]
  );

  const handleExportExcel = useCallback(async () => {
    setLoadingExcel(true);
    try {
      const link =
        activeTab === 0
          ? await exportBarterOneExcel(searchQuery)
          : await exportBarterTwoExcel(searchQuery);

      if (!link) {
        enqueueSnackbar('Ссылка для скачивания не найдена', { variant: 'error' });
        return;
      }

      saveAs(link, activeTab === 0 ? 'Бартер-1.xlsx' : 'Бартер-2.xlsx');
      enqueueSnackbar('Файл успешно загружен!');
    } catch (error) {
      // Текст ошибки бэкенда уже показан интерцептором axios.
      console.error(error);
    } finally {
      setLoadingExcel(false);
    }
  }, [activeTab, searchQuery, enqueueSnackbar]);

  const canExport = ['1', '2'].includes(`${user?.role}`);

  return (
    <Container maxWidth={settings.themeStretch ? false : 'lx'}>
      <CustomBreadcrumbs
        heading="Контракты - Бартер"
        links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Контракты - Бартер' }]}
        sx={{ mb: { xs: 3, md: 5 } }}
      />

      <Card>
        <Tabs
          value={activeTab}
          onChange={handleChangeTab}
          sx={{
            px: 2.5,
            boxShadow: `inset 0 -2px 0 0 ${alpha(theme.palette.grey[500], 0.08)}`,
            '& .MuiTab-root': {
              minHeight: 48,
              fontWeight: 600,
              fontSize: 14,
            },
          }}
        >
          {[
            { label: 'Бартер 1', total: countOne },
            { label: 'Бартер 2', total: countTwo },
          ].map((tab, index) => (
            <Tab
              key={tab.label}
              iconPosition="end"
              label={tab.label}
              icon={
                <Label variant={activeTab === index ? 'filled' : 'soft'} color="default">
                  {tab.total}
                </Label>
              }
            />
          ))}
        </Tabs>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          spacing={2}
          sx={{ p: 2.5 }}
        >
          <TextField
            fullWidth
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Поиск по клиенту или номеру контракта..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Iconify icon="eva:search-fill" sx={{ color: 'text.disabled' }} />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" edge="end" onClick={() => setSearch('')}>
                    <Iconify icon="eva:close-fill" />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
          />

          {canExport && (
            <LoadingButton
              variant="soft"
              color="primary"
              size="large"
              loading={loadingExcel}
              onClick={handleExportExcel}
              startIcon={<Iconify icon="healthicons:excel-logo" />}
              sx={{ flexShrink: 0 }}
            >
              {activeTab === 0 ? 'Excel: Бартер 1' : 'Excel: Бартер 2'}
            </LoadingButton>
          )}
        </Stack>

        <TableContainer sx={{ position: 'relative', overflow: 'unset' }}>
          {isValidating && (
            <LinearProgress
              sx={{ width: 1, height: 3, position: 'absolute', top: 0, left: 0, zIndex: 9 }}
            />
          )}

          <Scrollbar>
            {/* ── Бартер 1 ── */}
            {activeTab === 0 && (
              <Table size="small" sx={[{ minWidth: 960 }, pinnedColumns]}>
                <TableHeadCustom headLabel={TABLE_HEAD_ONE} />
                <TableBody>
                  {barterones.map((row) => (
                    <BarterOneTableRow key={row.barter_id} row={row} onAddResale={addResale} />
                  ))}
                  <TableNoData notFound={barteroneEmpty} />
                </TableBody>
              </Table>
            )}

            {/* ── Бартер 2 ── */}
            {activeTab === 1 && (
              <Table size="small" sx={[{ minWidth: 860 }, pinnedColumns]}>
                <TableHeadCustom headLabel={TABLE_HEAD_TWO} />
                <TableBody>
                  {bartertwos.map((row) => (
                    <BarterTwoTableRow key={row.barter_id} row={row} />
                  ))}
                  <TableNoData notFound={bartertwoEmpty} />
                </TableBody>
              </Table>
            )}
          </Scrollbar>
        </TableContainer>

        <TablePaginationCustom
          count={count}
          page={page}
          rowsPerPage={ROWS_PER_PAGE}
          rowsPerPageOptions={[]}
          onPageChange={handleChangePage}
          labelDisplayedRows={(i) => `${i.from}-${i.to} из ${i.count}`}
        />
      </Card>
    </Container>
  );
}
