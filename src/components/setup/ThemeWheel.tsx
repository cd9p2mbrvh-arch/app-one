import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Theme } from '@/content/manifest';
import { tap } from '@/feedback';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { fonts, useTheme } from '@/theme';
import { parseHex } from '@/theme/contrast';

import { AppText } from '../AppText';

type Props = {
  themes: Theme[];
  selectedId: string;
  onSelect: (id: string) => void;
  size: number;
};

/** Ring geometry, as fractions of the wheel's radius. */
const INNER = 0.56;
const OUTER = 0.94;
/** The colour ring is drawn as thin strips this many degrees wide. */
const STRIP = 4;

const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
const point = (c: number, r: number, deg: number) => ({
  x: c + r * Math.cos(rad(deg)),
  y: c + r * Math.sin(rad(deg)),
});

/** A ring segment from angle a0 to a1 (degrees, 0 = top, clockwise). */
export function ringPath(c: number, r0: number, r1: number, a0: number, a1: number) {
  const p0 = point(c, r1, a0);
  const p1 = point(c, r1, a1);
  const p2 = point(c, r0, a1);
  const p3 = point(c, r0, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${p0.x} ${p0.y}A${r1} ${r1} 0 ${large} 1 ${p1.x} ${p1.y}L${p2.x} ${p2.y}A${r0} ${r0} 0 ${large} 0 ${p3.x} ${p3.y}Z`;
}

/** Colour of the ring at an angle: each theme's colour at its slice's middle, blending in between. */
export function ringColor(colors: string[], deg: number): string {
  const n = colors.length;
  const slice = 360 / n;
  const u = ((((deg - slice / 2) / slice) % n) + n) % n;
  const i = Math.floor(u);
  const f = u - i;
  const a = parseHex(colors[i]);
  const b = parseHex(colors[(i + 1) % n]);
  const mix = (x: number, y: number) => Math.round(x + (y - x) * f);
  return `rgb(${mix(a.r, b.r)}, ${mix(a.g, b.g)}, ${mix(a.b, b.b)})`;
}

/** Which slice a touch at (x, y) falls in. */
export function sliceAt(x: number, y: number, c: number, count: number): number {
  const deg = ((Math.atan2(x - c, c - y) * 180) / Math.PI + 360) % 360;
  return Math.floor(deg / (360 / count)) % count;
}

/**
 * Themes on a soft colour wheel: one ring whose colours blend from theme to
 * theme, fine line icons, and a glass frame that springs round to the chosen
 * theme. A tap presses the frame in, then it springs out with a haptic.
 */
export function ThemeWheel({ themes, selectedId, onSelect, size }: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const c = size / 2;
  const r0 = c * INNER;
  const r1 = c * OUTER;
  const slice = 360 / themes.length;
  const index = Math.max(
    0,
    themes.findIndex((t) => t.id === selectedId),
  );
  const selected = themes[index];

  // The frame's angle keeps counting past 360 so it always takes the short way round.
  const angle = useRef(index * slice);
  const [turn] = useState(() => new Animated.Value(index * slice));
  const [squeeze] = useState(() => new Animated.Value(1));
  const [label] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const target = index * slice;
    let delta = (((target - angle.current) % 360) + 360) % 360;
    if (delta > 180) delta -= 360;
    if (delta === 0) return;
    angle.current += delta;
    label.setValue(0);
    if (reduceMotion) {
      turn.setValue(angle.current);
      label.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.spring(turn, {
        toValue: angle.current,
        friction: 9,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(label, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [index, slice, turn, label, reduceMotion]);

  const choose = (i: number) => {
    tap();
    if (!reduceMotion) {
      // Tactile press: a quick press-in, then a springy release.
      Animated.sequence([
        Animated.timing(squeeze, { toValue: 0.95, duration: 70, useNativeDriver: true }),
        Animated.spring(squeeze, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
      ]).start();
    }
    if (themes[i].id !== selectedId) onSelect(themes[i].id);
  };

  const onTouch = (e: GestureResponderEvent) => {
    const { locationX: x, locationY: y } = e.nativeEvent;
    if (Math.hypot(x - c, y - c) < r0 * 0.75) return; // the middle shows the name
    choose(sliceAt(x, y, c, themes.length));
  };

  const accents = themes.map((t) => t.accent ?? colors.primary);
  // 90 thin strips make one smooth ring (the React compiler keeps this memoised).
  const strips: { d: string; fill: string }[] = [];
  for (let a = 0; a < 360; a += STRIP) {
    strips.push({
      d: ringPath(c, r0, r1, a, a + STRIP + 0.6),
      fill: ringColor(accents, a + STRIP / 2),
    });
  }

  const frameRotate = turn.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
    extrapolate: 'extend',
  });
  const iconRadius = (r0 + r1) / 2;
  const hub = r0 - 8;

  return (
    <View
      testID="theme-wheel"
      style={{ width: size, height: size }}
      onStartShouldSetResponder={() => true}
      onResponderRelease={onTouch}
    >
      {/* Solid strips, softened once as a whole: overlapping see-through strips
          would show thin dark seams. */}
      <View style={[StyleSheet.absoluteFill, { opacity: 0.9 }]} pointerEvents="none">
        <Svg width={size} height={size}>
          {strips.map((s, i) => (
            <Path key={i} d={s.d} fill={s.fill} />
          ))}
        </Svg>
      </View>

      {/* The glass frame that springs round to the chosen theme. */}
      <Animated.View
        pointerEvents="none"
        testID="theme-wheel-frame"
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ rotate: frameRotate }, { scale: squeeze }] },
        ]}
      >
        <Svg width={size} height={size}>
          <Path
            d={ringPath(c, r0 - 4, r1 + 6, 3, slice - 3)}
            fill="none"
            stroke="#1D3144"
            strokeOpacity={0.12}
            strokeWidth={7}
            strokeLinejoin="round"
          />
          <Path
            d={ringPath(c, r0 - 4, r1 + 6, 3, slice - 3)}
            fill="#FFFFFF"
            fillOpacity={0.2}
            stroke="#FFFFFF"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>

      {/* Line icons, and an invisible button per theme for VoiceOver. */}
      {themes.map((t, i) => {
        const p = point(c, iconRadius, i * slice + slice / 2);
        const on = i === index;
        return (
          <Pressable
            key={t.id}
            onPress={() => choose(i)}
            accessibilityRole="button"
            accessibilityLabel={t.label}
            accessibilityHint={t.tagline}
            accessibilityState={{ selected: on }}
            style={[styles.iconHit, { left: p.x - 28, top: p.y - 28 }]}
          >
            <Ionicons name={t.icon} size={on ? 26 : 22} color="#FFFFFF" />
          </Pressable>
        );
      })}

      {/* Glass hub with the chosen theme's name. */}
      <View
        pointerEvents="none"
        style={[
          styles.hub,
          {
            left: c - hub,
            top: c - hub,
            width: hub * 2,
            height: hub * 2,
            borderRadius: hub,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: label,
            transform: [
              { translateY: label.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
            ],
          }}
        >
          <AppText style={[styles.name, { color: colors.text }]} testID="theme-wheel-name">
            {selected.label}
          </AppText>
          {selected.tagline ? (
            <AppText style={[styles.tagline, { color: colors.textMuted }]}>
              {selected.tagline.toUpperCase()}
            </AppText>
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconHit: {
    position: 'absolute',
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hub: {
    position: 'absolute',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  name: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, letterSpacing: 0.3 },
  tagline: {
    fontFamily: fonts.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 1.6,
    textAlign: 'center',
  },
});
