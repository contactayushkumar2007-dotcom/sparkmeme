import GeneratorView from './GeneratorView';
import type { SavedItem } from '../types';

interface HomeViewProps {
  onSave: (item: SavedItem) => void;
  onRequireAuth: () => void;
}

export default function HomeView({ onSave, onRequireAuth }: HomeViewProps) {
  return (
    <GeneratorView
      type="dark-jokes"
      onBack={() => undefined}
      onSave={onSave}
      onRequireAuth={onRequireAuth}
      showBack={false}
    />
  );
}
