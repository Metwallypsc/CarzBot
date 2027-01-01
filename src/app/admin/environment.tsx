'use client';
import { createContext, useContext } from 'react';
export const Staging = createContext(false);
export const useStaging = () => useContext(Staging);
