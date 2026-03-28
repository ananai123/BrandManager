import React from 'react';
import { CloseIcon } from './icons/CloseIcon';
import { SearchIcon } from './icons/SearchIcon';

interface SearchBarProps {
  searchQuery: string;
  onSearch: (query: string) => void;
}

const SearchBar: React.FC<SearchBarProps> = ({ 
  searchQuery,
  onSearch
}) => {
  const [localQuery, setLocalQuery] = React.useState(searchQuery);

  const handleSearch = () => {
    onSearch(localQuery);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <div className="py-4">
      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-1 mb-2">Buscar</h3>
      <div className="relative w-full flex gap-2">
        <div className="relative flex-grow">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <SearchIcon className="h-4 w-4 text-gray-500" />
            </div>
            <input
            type="text"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Nome do arquivo..."
            className="block w-full pl-9 pr-3 py-2 text-sm border border-[#342a4d] rounded-lg leading-5 bg-[#190f2e] text-gray-300 placeholder-gray-500 focus:outline-none focus:bg-[#190f2e] focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors duration-200"
            />
            {localQuery && (
            <button
                onClick={() => { setLocalQuery(''); onSearch(''); }}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-white"
            >
                <CloseIcon className="h-3 w-3" />
            </button>
            )}
        </div>
        <button
            onClick={handleSearch}
            className="px-3 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors duration-200"
        >
            Buscar
        </button>
      </div>
    </div>
  );
};

export default SearchBar;