// src/store/gameStore.js
import { create } from 'zustand';
import { supabase } from '../lib/supabase';

// cell key formatı: "catIndex_row_col"
// catIndex: hangi sub-grid (1'den başlar, 0 = name kolonu)
// row: kişi index'i (0..grid_size-1)
// col: o kategorideki item index'i (0..grid_size-1)

const buildEmptyState = (puzzle) => {
  // Her sub-grid için (categories.length - 1 adet) boş state
  const cells = {};
  const catCount = puzzle.categories.length - 1; // name hariç
  for (let cat = 1; cat <= catCount; cat++) {
    for (let row = 0; row < puzzle.grid_size; row++) {
      for (let col = 0; col < puzzle.grid_size; col++) {
        cells[`${cat}_${row}_${col}`] = null; // null | 'check' | 'cross'
      }
    }
  }
  return cells;
};

// Satırda veya sütunda zaten bir 'check' var mı kontrol et
const hasCheckInRow = (cells, cat, row, gridSize) => {
  for (let col = 0; col < gridSize; col++) {
    if (cells[`${cat}_${row}_${col}`] === 'check') return true;
  }
  return false;
};

const hasCheckInCol = (cells, cat, col, gridSize) => {
  for (let row = 0; row < gridSize; row++) {
    if (cells[`${cat}_${row}_${col}`] === 'check') return true;
  }
  return false;
};

// Bir satırda ✓ konulunca aynı satırdaki diğerleri otomatik ✕ olur
// Bir sütunda ✓ konulunca aynı sütundaki diğerleri otomatik ✕ olur
const applyAutoConstraints = (cells, cat, row, col, gridSize) => {
  const next = { ...cells };
  for (let c = 0; c < gridSize; c++) {
    if (c !== col) {
      const k = `${cat}_${row}_${c}`;
      if (next[k] === null) next[k] = 'cross';
    }
  }
  for (let r = 0; r < gridSize; r++) {
    if (r !== row) {
      const k = `${cat}_${r}_${col}`;
      if (next[k] === null) next[k] = 'cross';
    }
  }
  return next;
};

export const useGameStore = create((set, get) => ({
  puzzle: null,
  cells: {},
  usedClues: [],
  completed: false,
  elapsedSeconds: 0,
  loading: false,
  error: null,

  // Puzzle + kullanıcı progress yükle
  loadPuzzle: async (puzzleId, userId) => {
    set({ loading: true, error: null });
    try {
      const { data: puzzle, error: pErr } = await supabase
        .from('puzzles')
        .select('*')
        .eq('id', puzzleId)
        .single();
      console.log('Puzzle result:', puzzle, 'Error:', pErr);
      if (pErr) throw pErr;

      const { data: progress } = await supabase
        .from('user_progress')
        .select('*')
        .eq('puzzle_id', puzzleId)
        .eq('user_id', userId)
        .maybeSingle();

      const cells = progress?.cell_state ?? buildEmptyState(puzzle);
      set({
        puzzle,
        cells,
        usedClues: progress?.used_clues ?? [],
        completed: progress?.completed ?? false,
        elapsedSeconds: progress?.elapsed_seconds ?? 0,
        loading: false,
      });
    } catch (e) {
      set({ error: e.message, loading: false });
    }
  },

  // Hücreye tıklama: null → check → cross → null döngüsü
  // check koyarken önce constraint kontrolü yapılır
  tapCell: (cat, row, col) => {
    const { cells, puzzle } = get();
    const key = `${cat}_${row}_${col}`;
    const current = cells[key];
    let next = { ...cells };

    if (current === null) {
      // check koymak istiyoruz — satır/sütunda başka check var mı?
      if (hasCheckInRow(cells, cat, row, puzzle.grid_size) ||
          hasCheckInCol(cells, cat, col, puzzle.grid_size)) {
        // check koyamayız, direkt cross'a geç
        next[key] = 'cross';
      } else {
        next[key] = 'check';
        next = applyAutoConstraints(next, cat, row, col, puzzle.grid_size);
      }
    } else if (current === 'check') {
      // check → cross (auto constraint'leri geri al)
      next[key] = 'cross';
      // auto eklenen cross'ları temizle (sadece null'a dön, başkası koymuşsa dokunma)
      for (let c = 0; c < puzzle.grid_size; c++) {
        if (c !== col) {
          const k = `${cat}_${row}_${c}`;
          if (next[k] === 'cross') next[k] = null;
        }
      }
      for (let r = 0; r < puzzle.grid_size; r++) {
        if (r !== row) {
          const k = `${cat}_${r}_${col}`;
          if (next[k] === 'cross') next[k] = null;
        }
      }
    } else {
      // cross → null
      next[key] = null;
    }

    set({ cells: next });
    get().checkCompletion();
  },

  // Tüm grid doğru mu?
  checkCompletion: () => {
    const { cells, puzzle } = get();
    if (!puzzle) return;
    const solution = puzzle.solution; // {"0":[0,1], "1":[1,0], ...}
    const catCount = puzzle.categories.length - 1;

    let allCorrect = true;
    for (let row = 0; row < puzzle.grid_size; row++) {
      const expectedCols = solution[String(row)]; // [catIndex1_col, catIndex2_col, ...]
      for (let catIdx = 0; catIdx < catCount; catIdx++) {
        const cat = catIdx + 1;
        const expectedCol = expectedCols[catIdx];
        const key = `${cat}_${row}_${expectedCol}`;
        if (cells[key] !== 'check') { allCorrect = false; break; }
      }
      if (!allCorrect) break;
    }

    if (allCorrect) set({ completed: true });
  },

  // İpucu kullan — clue id'sini used_clues'a ekle
  useClue: (clueId) => {
    const { usedClues } = get();
    if (!usedClues.includes(clueId)) {
      set({ usedClues: [...usedClues, clueId] });
    }
  },

  // Supabase'e kaydet (debounce ile çağır)
  saveProgress: async (userId) => {
    const { puzzle, cells, usedClues, completed, elapsedSeconds } = get();
    if (!puzzle || !userId) return;
    await supabase.from('user_progress').upsert({
      user_id: userId,
      puzzle_id: puzzle.id,
      cell_state: cells,
      used_clues: usedClues,
      completed,
      elapsed_seconds: elapsedSeconds,
    }, { onConflict: 'user_id,puzzle_id' });
  },

  tickTimer: () => set((s) => ({ elapsedSeconds: s.elapsedSeconds + 1 })),

  reset: () => set({
    puzzle: null, cells: {}, usedClues: [],
    completed: false, elapsedSeconds: 0,
  }),
}));
