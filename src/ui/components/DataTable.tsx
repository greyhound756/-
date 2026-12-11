import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useTheme } from '@/ui/theme';
import { haptics } from '@/utils/haptics';
import { AppText } from './AppText';

export interface Column<T> {
  key: string;
  label: string;
  width: number;
  /** Sort value. Omit to make the column unsortable. */
  sort?: (row: T) => number | string;
  /** Cell text. */
  text: (row: T) => string;
  align?: 'left' | 'right' | 'center';
  strong?: boolean;
  /** Raw color for the cell (token value). */
  tint?: (row: T) => string | undefined;
}

export interface DataTableProps<T> {
  rows: T[];
  rowKey: (row: T) => string;
  /** Fixed left column (name). */
  first: Column<T>;
  columns: Column<T>[];
  initialSort?: { key: string; dir: 'asc' | 'desc' };
  onRowPress?: (row: T) => void;
  /** Accent the row (e.g. your clients, your club). */
  highlight?: (row: T) => boolean;
  /** Rank number column. */
  ranked?: boolean;
  /** Initial number of rows; a "show more" row loads the rest. */
  pageSize?: number;
  moreLabel?: (left: number) => string;
  emptyText?: string;
}

/**
 * Dense, sortable table: fixed name column on the left, the rest scrolls horizontally.
 * Tap a header to sort; tap again to flip direction.
 */
export function DataTable<T>({
  rows,
  rowKey,
  first,
  columns,
  initialSort,
  onRowPress,
  highlight,
  ranked,
  pageSize = 60,
  moreLabel,
  emptyText,
}: DataTableProps<T>) {
  const t = useTheme();
  const [sort, setSort] = useState(initialSort ?? null);
  const [limit, setLimit] = useState(pageSize);
  // Never let a header label truncate: widen the column to fit it (and the sort arrow).
  const charW = t.typography.cellHeader.size * 0.68;
  columns = columns.map((c) => ({ ...c, width: Math.max(c.width, Math.ceil(c.label.length * charW + t.spacing.md + (c.sort ? 12 : 0))) }));
  const all = [first, ...columns];

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = all.find((c) => c.key === sort.key);
    if (!col?.sort) return rows;
    const get = col.sort;
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort?.key, sort?.dir]);

  const shown = sorted.slice(0, limit);
  const rowH = t.sizes.tableRow;
  const headH = t.sizes.tableHeader;
  const rankW = ranked ? 26 : 0;

  const onSort = (c: Column<T>) => {
    if (!c.sort) return;
    haptics.tap();
    setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: typeof c.sort!(rows[0]) === 'string' ? 'asc' : 'desc' }));
  };

  const header = (c: Column<T>, flex?: boolean) => {
    const active = sort?.key === c.key;
    const Icon = sort?.dir === 'asc' ? ChevronUp : ChevronDown;
    return (
      <Pressable
        key={c.key}
        onPress={() => onSort(c)}
        disabled={!c.sort}
        accessibilityRole={c.sort ? 'button' : undefined}
        style={{
          width: flex ? undefined : c.width,
          flex: flex ? 1 : undefined,
          height: headH,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: c.align === 'left' || flex ? 'flex-start' : c.align === 'center' ? 'center' : 'flex-end',
          paddingHorizontal: t.spacing.xs + 2,
          gap: 1,
        }}
      >
        <AppText variant="cellHeader" color={active ? 'text' : 'textMuted'} numberOfLines={1}>
          {c.label.toUpperCase()}
        </AppText>
        {active ? <Icon size={10} color={t.colors.text} strokeWidth={2.8} /> : null}
      </Pressable>
    );
  };

  const cell = (c: Column<T>, r: T, flex?: boolean) => (
    <View
      key={c.key}
      style={{
        width: flex ? undefined : c.width,
        flex: flex ? 1 : undefined,
        height: rowH,
        justifyContent: 'center',
        paddingHorizontal: t.spacing.xs + 2,
      }}
    >
      <AppText
        variant={c.strong ? 'cellStrong' : 'cell'}
        tint={c.tint?.(r)}
        align={flex ? 'left' : (c.align ?? 'right')}
        numberOfLines={1}
        tabular
      >
        {c.text(r)}
      </AppText>
    </View>
  );

  const rowBg = (r: T, i: number) => (highlight?.(r) ? t.colors.tintBlue : i % 2 === 1 ? t.colors.background : t.colors.card);

  if (!rows.length) {
    return (
      <View style={{ backgroundColor: t.colors.card, borderRadius: t.radii.md, padding: t.spacing.lg }}>
        <AppText variant="label" color="textSecondary">
          {emptyText ?? '—'}
        </AppText>
      </View>
    );
  }

  return (
    <View style={{ backgroundColor: t.colors.card, borderRadius: t.radii.md, borderWidth: 1, borderColor: t.colors.border, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row' }}>
        {/* Fixed left column */}
        <View style={{ width: t.sizes.tableNameCol + rankW, borderRightWidth: 1, borderRightColor: t.colors.border }}>
          <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: t.colors.border }}>
            {ranked ? <View style={{ width: rankW }} /> : null}
            {header(first, true)}
          </View>
          {shown.map((r, i) => (
            <Pressable
              key={rowKey(r)}
              disabled={!onRowPress}
              onPress={() => onRowPress?.(r)}
              style={({ pressed }) => ({ flexDirection: 'row', backgroundColor: rowBg(r, i), opacity: pressed ? 0.6 : 1 })}
            >
              {ranked ? (
                <View style={{ width: rankW, height: rowH, justifyContent: 'center', paddingLeft: t.spacing.sm }}>
                  <AppText variant="cell" color="textMuted" tabular>
                    {i + 1}
                  </AppText>
                </View>
              ) : null}
              {cell(first, r, true)}
            </Pressable>
          ))}
        </View>
        {/* Scrolling columns */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
          <View style={{ flexGrow: 1 }}>
            <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: t.colors.border }}>{columns.map((c) => header(c))}</View>
            {shown.map((r, i) => (
              <Pressable
                key={rowKey(r)}
                disabled={!onRowPress}
                onPress={() => onRowPress?.(r)}
                style={({ pressed }) => ({ flexDirection: 'row', backgroundColor: rowBg(r, i), opacity: pressed ? 0.6 : 1 })}
              >
                {columns.map((c) => cell(c, r))}
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
      {sorted.length > limit ? (
        <Pressable
          onPress={() => setLimit((l) => l + pageSize)}
          style={({ pressed }) => ({ padding: t.spacing.md, alignItems: 'center', borderTopWidth: 1, borderTopColor: t.colors.border, opacity: pressed ? 0.6 : 1 })}
        >
          <AppText variant="labelStrong" color="link">
            {moreLabel ? moreLabel(sorted.length - limit) : `+${sorted.length - limit}`}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Compact label/value grid for dense "facts" blocks (bio, contract). */
export function FactGrid({ items, columns = 2 }: { items: [string, string][]; columns?: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {items.map(([k, v]) => (
        <View key={k} style={{ width: `${100 / columns}%`, paddingVertical: t.spacing.xs + 1, paddingRight: t.spacing.sm }}>
          <AppText variant="cellHeader" color="textMuted" numberOfLines={1}>
            {k.toUpperCase()}
          </AppText>
          <AppText variant="cellStrong" numberOfLines={1} tabular>
            {v}
          </AppText>
        </View>
      ))}
    </View>
  );
}
