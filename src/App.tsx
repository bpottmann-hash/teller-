import { useEffect, useState } from 'react';
import { BookOpen, ChartLine, Home, User } from 'lucide-react';
import Onboarding from './components/Onboarding';
import Progress from './components/Progress';
import ProfileView from './components/ProfileView';
import { RecipeDetail, RecipeList } from './components/Recipes';
import Today from './components/Today';
import { ToastHost } from './components/ui';
import type { Recipe } from './lib/recipes';
import { useAppState } from './lib/store';

type Tab = 'heute' | 'rezepte' | 'fortschritt' | 'profil';

export default function App() {
  const { profile } = useAppState();
  const [tab, setTab] = useState<Tab>('heute');
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => { window.scrollTo(0, 0); }, [tab, recipe]);

  if (!profile || editing) {
    return (
      <div className="app" style={{ paddingBottom: 0 }}>
        <Onboarding initial={profile} onDone={() => { setEditing(false); setTab('heute'); }} />
      </div>
    );
  }

  const open = (r: Recipe) => setRecipe(r);
  const tabs: [Tab, string, typeof Home][] = [['heute', 'Heute', Home], ['rezepte', 'Rezepte', BookOpen], ['fortschritt', 'Fortschritt', ChartLine], ['profil', 'Profil', User]];

  return (
    <div className="app">
      {recipe ? (
        <RecipeDetail recipe={recipe} profile={profile} onBack={() => setRecipe(null)} />
      ) : tab === 'heute' ? (
        <Today profile={profile} onOpenRecipe={open} />
      ) : tab === 'rezepte' ? (
        <RecipeList onOpen={open} />
      ) : tab === 'fortschritt' ? (
        <Progress profile={profile} />
      ) : (
        <ProfileView profile={profile} onEdit={() => setEditing(true)} />
      )}
      <nav className="tabbar">
        <div className="tabbar-inner">
          {tabs.map(([k, l, Icon]) => (
            <button key={k} className={`tab ${tab === k && !recipe ? 'on' : ''}`} onClick={() => { setRecipe(null); setTab(k); }}>
              <Icon size={22} strokeWidth={tab === k && !recipe ? 2.4 : 1.8} />
              {l}
            </button>
          ))}
        </div>
      </nav>
      <ToastHost />
    </div>
  );
}
