import { useState } from 'react'

import ResultPanel from '../components/VocabLookup/ResultPanel'
import SearchBar, { type VocabLookupResult } from '../components/VocabLookup/SearchBar'

export default function VocabLookupScreen() {
  const [selectedVocab, setSelectedVocab] = useState<VocabLookupResult | null>(null)

  return (
    <section className="space-y-5">
      <div className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
        <SearchBar onSelect={setSelectedVocab} />
      </div>
      <ResultPanel vocab={selectedVocab} />
    </section>
  )
}
