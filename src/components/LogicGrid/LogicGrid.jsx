import React, { useMemo } from 'react';
import {
  View, Text, ScrollView, StyleSheet, useWindowDimensions,
} from 'react-native';

const LABEL_WIDTH = 64;   // sol isim kolonu genişliği
const GAP = 3;            // hücre arası boşluk
const BORDER = 1;         // subgrid arası ayırıcı

export const LogicGrid = ({ puzzle, cells, onTap }) => {
  const { width: screenWidth } = useWindowDimensions();
  const { grid_size, categories } = puzzle;

  // categories[0] = Name (row labels), categories[1..] = sub-grid columns
  const rowCategory = categories[0];
  const colCategories = categories.slice(1);
  const subGridCount = colCategories.length;

  // Ekrana göre hücre boyutunu hesapla
  const cellSize = useMemo(() => {
    const available = screenWidth - LABEL_WIDTH - 32; // 32 = padding
    const totalGridWidth = available - (subGridCount - 1) * BORDER;
    const perSubGrid = totalGridWidth / subGridCount;
    const cell = Math.floor((perSubGrid - (grid_size - 1) * GAP) / grid_size);
    return Math.max(cell, 28); // minimum 28px
  }, [screenWidth, subGridCount, grid_size]);

  const subGridWidth = cellSize * grid_size + GAP * (grid_size - 1);
  const headerHeight = 52; // kategori adı + item adları için

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.container}>

        {/* ── Üst başlıklar (kategori adı + item adları) ── */}
        <View style={[styles.headerRow, { marginLeft: LABEL_WIDTH + GAP }]}>
          {colCategories.map((cat, catIdx) => (
            <View
              key={catIdx}
              style={[styles.catHeaderBlock, { width: subGridWidth, marginLeft: catIdx > 0 ? BORDER : 0 }]}
            >
              {/* Kategori adı */}
              <Text style={styles.catName} numberOfLines={1}>{cat.name}</Text>
              {/* Item adları */}
              <View style={styles.itemHeaderRow}>
                {cat.items.map((item, i) => (
                  <View key={i} style={{ width: cellSize, alignItems: 'center' }}>
                    <Text style={styles.itemLabel} numberOfLines={2} adjustsFontSizeToFit>
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>

        {/* ── Satırlar: sol etiket + sub-grid'ler ── */}
        {rowCategory.items.map((rowName, rowIdx) => (
          <View key={rowIdx} style={styles.dataRow}>
            {/* Sol etiket */}
            <View style={[styles.rowLabel, { width: LABEL_WIDTH }]}>
              <Text style={styles.rowLabelText} numberOfLines={2} adjustsFontSizeToFit>
                {rowName}
              </Text>
            </View>

            {/* Her sub-grid'den bu satırın hücreleri */}
            {colCategories.map((cat, catIdx) => {
              const realCatIndex = catIdx + 1;
              return (
                <View
                  key={catIdx}
                  style={{
                    marginLeft: catIdx === 0 ? GAP : BORDER + GAP,
                  }}
                >
                  {/* Sadece bu satırın hücrelerini render et */}
                  <View style={{ flexDirection: 'row', gap: GAP }}>
                    {cat.items.map((_, colIdx) => {
                      const key = `${realCatIndex}_${rowIdx}_${colIdx}`;
                      const state = cells[key] ?? null;
                      return (
                        <SingleCell
                          key={colIdx}
                          cat={realCatIndex}
                          row={rowIdx}
                          col={colIdx}
                          state={state}
                          onTap={onTap}
                          cellSize={cellSize}
                        />
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

// ── Tek hücre (inline) ──
import { TouchableOpacity } from 'react-native';

const SingleCell = ({ cat, row, col, state, onTap, cellSize }) => (
  <TouchableOpacity
    style={[
      styles.cell,
      { width: cellSize, height: cellSize },
      state === 'check' && styles.cellCheck,
      state === 'cross' && styles.cellCross,
    ]}
    onPress={() => onTap(cat, row, col)}
    activeOpacity={0.65}
  >
    {state === 'check' && <Text style={styles.checkMark}>✓</Text>}
    {state === 'cross' && <Text style={styles.crossMark}>✕</Text>}
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    marginBottom: GAP,
  },
  catHeaderBlock: {
    alignItems: 'center',
  },
  catName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5F5E5A',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  itemHeaderRow: {
    flexDirection: 'row',
    gap: GAP,
  },
  itemLabel: {
    fontSize: 9,
    color: '#888780',
    textAlign: 'center',
    lineHeight: 12,
    minHeight: 24,
  },
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: GAP,
  },
  rowLabel: {
    justifyContent: 'center',
    paddingRight: 6,
  },
  rowLabelText: {
    fontSize: 11,
    color: '#3d3d3a',
    textAlign: 'right',
    fontWeight: '500',
  },
  cell: {
    borderWidth: 0.5,
    borderColor: '#D3D1C7',
    backgroundColor: '#F1EFE8',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 3,
  },
  cellCheck: {
    backgroundColor: '#EAF3DE',
    borderColor: '#3B6D11',
  },
  cellCross: {
    backgroundColor: '#fff',
    borderColor: '#D3D1C7',
  },
  checkMark: {
    fontSize: 13,
    color: '#3B6D11',
    fontWeight: '700',
  },
  crossMark: {
    fontSize: 12,
    color: '#E24B4A',
    fontWeight: '500',
  },
});
