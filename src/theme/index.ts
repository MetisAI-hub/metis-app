// Metis design tokens. Black, bone and Blaze orange. Anton for headlines,
// JetBrains Mono for labels and readouts, Inter for body copy.
export const color = {
  bg: '#0A0A0A',
  panel: '#141413',
  line: '#2B2A27',
  tick: '#4A4842',
  bone: '#F2EFE6',
  dim: '#9C978A',
  blaze: '#FF6A00',
  blazeDeep: '#22170E',
  blazeEdge: '#4A2C12',
  ok: '#7BD88F',
} as const;

export const font = {
  head: 'Anton_400Regular',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
  body: 'Inter_400Regular',
  bodyMid: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 4, md: 6, lg: 8 } as const;
