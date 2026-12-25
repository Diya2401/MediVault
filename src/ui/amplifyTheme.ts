import type { Theme } from '@aws-amplify/ui-react'

// Amplify UI theme tuned to MediVault's calm senior-friendly blue palette
export const mediVaultAmplifyTheme: Theme = {
  name: 'medivault-calm-blue',
  tokens: {
    fonts: {
      default: {
        variable: { value: '"DM Sans", ui-sans-serif, system-ui, sans-serif' },
        static: { value: '"DM Sans", ui-sans-serif, system-ui, sans-serif' },
      },
    },
    colors: {
      brand: {
        primary: {
          10: { value: '#EAF3FF' },
          20: { value: '#D6E7FF' },
          40: { value: '#7EB0F2' },
          60: { value: '#3D7BD1' },
          80: { value: '#205EB5' },
          90: { value: '#194D98' },
          100: { value: '#1355A8' },
        },
      },
      font: {
        primary: { value: '#132238' },
        secondary: { value: '#43566C' },
      },
      border: {
        primary: { value: '#DAE3EE' },
      },
    },
    radii: {
      small: { value: '10px' },
      medium: { value: '12px' },
      large: { value: '16px' },
    },
  },
}
