import { useState } from 'react'

import ResultPanel from '../components/VocabLookup/ResultPanel'
import SearchBar, { type VocabLookupResult } from '../components/VocabLookup/SearchBar'

export default function VocabLookupScreen() {
  const [selectedVocab, setSelectedVocab] = useState<VocabLookupResult | null>(null)

  return (
    <section className="space-y-6">
      <div className="border-2 border-bauhaus-foreground bg-white p-5 shadow-hard sm:p-6">
        <SearchBar onSelect={setSelectedVocab} />
      </div>
      <ResultPanel vocab={selectedVocab} />
    </section>
  )
}
