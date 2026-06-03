import React, { useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet,
  TouchableOpacity, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import { useGameStore } from '../store/gameStore';
import { supabase } from '../lib/supabase';
import {LogicGrid} from "../components/LogicGrid/LogicGrid";

const formatTime = (s) => {
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const sec = (s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
};

export const GameScreen = ({ route, navigation }) => {
  const puzzleId = route?.params?.puzzleId ?? '44f96121-a787-4fe7-b65b-1c1dbe1306b2';
  const saveTimer = useRef(null);

  const {
    puzzle, cells, usedClues, completed,
    elapsedSeconds, loading, error,
    loadPuzzle, tapCell, useClue, saveProgress, tickTimer,
  } = useGameStore();

  // Kullanıcı
  const [userId, setUserId] = React.useState(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user?.id));
  }, []);

  // Puzzle yükle
  useEffect(() => {
    if (userId) loadPuzzle(puzzleId, userId);
  }, [puzzleId, userId]);

  // Süre sayacı
  useEffect(() => {
    if (completed || loading) return;
    const id = setInterval(tickTimer, 1000);
    return () => clearInterval(id);
  }, [completed, loading]);

  // Otomatik kaydet (her 10 saniyede bir)
  const save = useCallback(() => {
    if (userId) saveProgress(userId);
  }, [userId]);

  useEffect(() => {
    saveTimer.current = setInterval(save, 10_000);
    return () => {
      clearInterval(saveTimer.current);
      save(); // unmount'ta son kayıt
    };
  }, [save]);

  // Tamamlanınca kaydet + bildirim
  useEffect(() => {
    if (completed && userId) {
      saveProgress(userId);
    }
  }, [completed]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#534AB7" />
      </SafeAreaView>
    );
  }

  if (error || !puzzle) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errorText}>{error ?? 'Puzzle yüklenemedi'}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      {/* ── NAV ── */}
      <View style={styles.nav}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navBtn}>
          <Text style={styles.navBtnText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>
          {puzzle.difficulty.charAt(0).toUpperCase() + puzzle.difficulty.slice(1)} Lvl {puzzle.level_number}
        </Text>
        <View style={styles.timer}>
          <Text style={styles.timerText}>{formatTime(elapsedSeconds)}</Text>
        </View>
      </View>

      {/* ── İÇERİK ── */}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Tamamlandı banner */}
        {completed && (
          <View style={styles.completedBanner}>
            <Text style={styles.completedText}>🎉 Bulmacayı çözdün!</Text>
          </View>
        )}

        {/* Grid */}
        <View style={styles.gridWrapper}>
          <LogicGrid puzzle={puzzle} cells={cells} onTap={tapCell} />
        </View>

        {/* Hikaye */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Story</Text>
          <Text style={styles.storyText}>{puzzle.story}</Text>
        </View>

        {/* İpuçları */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Clues</Text>
          {puzzle.clues.map((clue) => {
            const isUsed = usedClues.includes(clue.id);
            return (
              <TouchableOpacity
                key={clue.id}
                style={[styles.clueRow, isUsed && styles.clueUsed]}
                onPress={() => useClue(clue.id)}
                activeOpacity={0.7}
              >
                <View style={[styles.clueNum, isUsed && styles.clueNumUsed]}>
                  <Text style={[styles.clueNumText, isUsed && styles.clueNumTextUsed]}>
                    {clue.id}
                  </Text>
                </View>
                <Text style={[styles.clueText, isUsed && styles.clueTextUsed]}>
                  {clue.text}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: '#E24B4A', fontSize: 14 },

  // Nav
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#D3D1C7',
  },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navBtnText: { fontSize: 28, color: '#534AB7', fontWeight: '300' },
  navTitle: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '500', color: '#2C2C2A' },
  timer: {
    width: 56, alignItems: 'flex-end',
    backgroundColor: '#EEEDFE',
    paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 8,
  },
  timerText: { fontSize: 13, fontWeight: '500', color: '#534AB7' },

  // Scroll
  scroll: { paddingBottom: 40 },

  // Completed
  completedBanner: {
    margin: 16,
    backgroundColor: '#EAF3DE',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: '#3B6D11',
  },
  completedText: { fontSize: 16, color: '#27500A', fontWeight: '500' },

  // Grid
  gridWrapper: {
    marginTop: 12,
    backgroundColor: '#faf9f7',
    borderTopWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: '#D3D1C7',
    paddingVertical: 12,
  },

  // Section
  section: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888780',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  storyText: { fontSize: 14, color: '#5F5E5A', lineHeight: 20 },

  // Clues
  clueRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#F1EFE8',
  },
  clueUsed: { opacity: 0.5 },
  clueNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#534AB7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  clueNumUsed: { backgroundColor: '#B4B2A9' },
  clueNumText: { fontSize: 11, color: '#fff', fontWeight: '600' },
  clueNumTextUsed: { color: '#fff' },
  clueText: { flex: 1, fontSize: 14, color: '#3d3d3a', lineHeight: 20 },
  clueTextUsed: {
    textDecorationLine: 'line-through',
    color: '#B4B2A9',
  },
});
