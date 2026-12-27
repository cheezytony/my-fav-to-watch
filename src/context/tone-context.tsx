import { createContext, type ReactElement, type ReactNode, useContext } from 'react';
import { COLORS, type ColorScheme, LIGHT_COLORS } from '@/theme';

export type Tone = 'dark' | 'light';

const ToneContext = createContext<Tone>('dark');

type ToneProviderProps = { tone: Tone; children: ReactNode };

/** The app is dark glass; onboarding wraps its screens in the light tone so text and controls read on cream. */
export const ToneProvider = ({ tone, children }: ToneProviderProps): ReactElement => <ToneContext.Provider value={tone}>{children}</ToneContext.Provider>;

export const useTone = (): Tone => useContext(ToneContext);

/** The colour scheme for the surface a component sits on. */
export const useColors = (): ColorScheme => (useContext(ToneContext) === 'light' ? LIGHT_COLORS : COLORS);
