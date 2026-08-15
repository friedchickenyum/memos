import { createContext, useContext } from "react";

export interface DigestArticleFilterValue {
  activeTag: string;
  selectTag: (tag: string) => void;
}

export const DigestArticleFilterContext = createContext<DigestArticleFilterValue | undefined>(undefined);

export const useDigestArticleFilter = () => useContext(DigestArticleFilterContext);
