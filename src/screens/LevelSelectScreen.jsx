import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView,
  TouchableOpacity, FlatList, ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';

const DIFFICULTIES = ['easy', 'normal', 'hard'];
const LABELS = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const COLORS = {
  easy:   { bg: '#EAF3DE', border: '#3B6D11', text: '#27500A' },
  normal: { bg: '#EEEDFE', border: '#534AB7', text: '#3C3489' },
  hard:   { bg: '#FCEBEB', border: '#E24B4A', text: '#A32D2D' },
};

export const LevelSelectScreen = ({ navigation }) => {
  const [selected, setSelected] = useState('easy');
  const [puzzles, setPuzzles] = useState([]);
  const [progress, setProgress] = useState({}); // puzzleId → completed
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadPuzzles(selected);
  }, [selected]);

  const loadPuzzles = async (difficulty) => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;

    const { data: puzzleList } = await supabase
      .from('puzzles')
      .select('id, title, level_number, grid_size')
      .eq('difficulty', difficulty)
      .order('level_number');

    if (puzzleList && userId) {
      const { data: progressList } = await supabase
        .from('user_progress')
        .select('puzzle_id, completed')
        .eq('user_id', userId)
        .in('puzzle_id', puzzleList.map(p => p.id));

      const progressMap = {};
      progressList?.forEach(p => { progressMap[p.puzzle_id] = p.completed; });
      setProgress(progressMap);
    }

    setPuzzles(puzzleList ?? []);
    setLoading(false);
  };

  const goToPuzzle = (puzzleId) => {
    navigation.navigate('Game', { puzzleId });
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Başlık */}
      <View style={styles.header}>
        <Text style={styles.title}>Cross Logic</Text>
      </View>

      {/* Zorluk seçici */}
      <View style={styles.tabs}>
        {DIFFICULTIES.map(d => (
          <TouchableOpacity
            key={d}
            style={[styles.tab, selected === d && { backgroundColor: COLORS[d].bg, borderColor: COLORS[d].border }]}
            onPress={() => setSelected(d)}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, selected === d && { color: COLORS[d].text }]}>
              {LABELS[d]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Liste */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#534AB7" />
      ) : (
        <FlatList
          data={puzzles}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>Henüz puzzle yok.</Text>
          }
          renderItem={({ item }) => {
            const done = progress[item.id];
            return (
              <TouchableOpacity
                style={[styles.card, done && styles.cardDone]}
                onPress={() => goToPuzzle(item.id)}
                activeOpacity={0.75}
              >
                <View style={styles.cardLeft}>
                  <Text style={styles.cardLevel}>Lvl {item.level_number}</Text>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardMeta}>{item.grid_size}×{item.grid_size} grid</Text>
                </View>
                <View style={styles.cardRight}>
                  {done
                    ? <Text style={styles.doneIcon}>✓</Text>
                    : <Text style={styles.arrowIcon}>›</Text>
                  }
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Çıkış */}
      <TouchableOpacity
        style={styles.signOutBtn}
        onPress={() => supabase.auth.signOut()}
      >
        <Text style={styles.signOutText}>Çıkış Yap</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },

  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28, fontWeight: '700', color: '#534AB7',
  },

  // Tabs
  tabs: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  tab: {
    flex: 1, paddingVertical: 8,
    borderRadius: 10, borderWidth: 0.5,
    borderColor: '#D3D1C7', alignItems: 'center',
    backgroundColor: '#F9F8F6',
  },
  tabText: { fontSize: 14, fontWeight: '500', color: '#888780' },

  // List
  list: { paddingHorizontal: 24, paddingBottom: 24, gap: 10 },
  empty: { textAlign: 'center', color: '#B4B2A9', marginTop: 40, fontSize: 14 },

  // Card
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#D3D1C7',
    backgroundColor: '#F9F8F6',
  },
  cardDone: {
    backgroundColor: '#EAF3DE',
    borderColor: '#3B6D11',
  },
  cardLeft: { flex: 1, gap: 2 },
  cardLevel: { fontSize: 11, color: '#888780', fontWeight: '500', textTransform: 'uppercase' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#2C2C2A' },
  cardMeta: { fontSize: 12, color: '#B4B2A9' },
  cardRight: { paddingLeft: 12 },
  doneIcon: { fontSize: 20, color: '#3B6D11', fontWeight: '700' },
  arrowIcon: { fontSize: 24, color: '#B4B2A9' },

  // Sign out
  signOutBtn: {
    margin: 24,
    padding: 14,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#D3D1C7',
    alignItems: 'center',
  },
  signOutText: { fontSize: 14, color: '#888780' },
});
