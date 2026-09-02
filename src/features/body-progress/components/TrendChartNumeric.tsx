import { Fragment } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { colors } from '../../../theme/colors';
import { typography } from '../../../theme/typography';

type Props = {
  points: { dateISO: string; value: number }[];
  unit?: string;
  title?: string;
  average?: { dateISO: string; value: number }[] | null;
};

const POINT_WIDTH = 44;
const MIN_WIDTH = 280;

export function TrendChartNumeric({
  points,
  unit = 'kg',
  title = 'Peso',
  average,
}: Props) {
  if (points.length === 0) return null;

  const width = Math.max(MIN_WIDTH, points.length * POINT_WIDTH);
  const height = 160;
  const padding = { top: 16, right: 12, bottom: 28, left: 36 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const values = points.map((p) => p.value);
  const avgValues = average?.map((p) => p.value) ?? [];
  const maxVal = Math.max(...values, ...avgValues);
  const minVal = Math.min(...values, ...avgValues);
  const span = Math.max(maxVal - minVal, 1);
  const paddedMin = minVal - span * 0.08;
  const paddedSpan = span * 1.16;

  function xAt(i: number) {
    return padding.left + (i / Math.max(points.length - 1, 1)) * chartW;
  }
  function yAt(v: number) {
    return padding.top + chartH - ((v - paddedMin) / paddedSpan) * chartH;
  }

  const line = points.map((p, i) => `${xAt(i)},${yAt(p.value)}`).join(' ');
  const avgLine =
    average && average.length > 1
      ? average.map((p, i) => `${xAt(i)},${yAt(p.value)}`).join(' ')
      : null;

  const labelStep = points.length > 10 ? Math.ceil(points.length / 6) : 1;

  return (
    <View>
      <Text style={[typography.subtitle, styles.title]}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={points.length > 8}>
        <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          <Line
            x1={padding.left}
            y1={padding.top + chartH}
            x2={width - padding.right}
            y2={padding.top + chartH}
            stroke={colors.border}
            strokeWidth={1}
          />
          {avgLine ? (
            <Polyline
              points={avgLine}
              fill="none"
              stroke={colors.orange}
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
          ) : null}
          <Polyline points={line} fill="none" stroke={colors.forest} strokeWidth={2.5} />
          {points.map((p, i) => (
            <Fragment key={p.dateISO}>
              <Circle cx={xAt(i)} cy={yAt(p.value)} r={3.5} fill={colors.forest} />
              {i % labelStep === 0 ? (
                <SvgText
                  x={xAt(i)}
                  y={height - 6}
                  fontSize={9}
                  fill={colors.textMuted}
                  textAnchor="middle"
                >
                  {p.dateISO.slice(8, 10)}/{p.dateISO.slice(5, 7)}
                </SvgText>
              ) : null}
            </Fragment>
          ))}
          <SvgText x={4} y={padding.top + 4} fontSize={9} fill={colors.textMuted}>
            {maxVal.toFixed(1)} {unit}
          </SvgText>
          <SvgText x={4} y={padding.top + chartH} fontSize={9} fill={colors.textMuted}>
            {minVal.toFixed(1)}
          </SvgText>
        </Svg>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: 8,
  },
});
