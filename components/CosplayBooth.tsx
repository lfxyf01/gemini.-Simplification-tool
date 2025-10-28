import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { GoogleGenAI, Modality } from '@google/genai';
import { cosplayLibraries as staticLibraries, freestyleOptions, realismEngines, CosplayCharacter, CosplayDetail, I18nString, CosplayLibrary } from '../data/cosplayData';
import { XIcon, UploadIcon, LockIcon, UsersIcon, SparklesIcon, ChevronUpIcon, PlusIcon, TrashIcon } from './IconComponents';
import LoadingSpinner from './LoadingSpinner';
import { TranslationKey } from '../data/translations';
import { ImageModal } from './Panels';
import { Actor } from '../types';

// --- Actor Storage Utilities ---
const getActors = (): Actor[] => {
  try {
    const actorsJson = localStorage.getItem('myActors');
    return actorsJson ? JSON.parse(actorsJson) : [];
  } catch (error) {
    console.error('Failed to get actors:', error);
    return [];
  }
};

const saveActor = (actorData: Omit<Actor, 'id' | 'createdAt'>): Actor => {
  try {
    const actors = getActors();
    const newActor: Actor = {
      id: Date.now().toString(),
      ...actorData,
      createdAt: new Date().toISOString(),
    };
    actors.push(newActor);
    localStorage.setItem('myActors', JSON.stringify(actors));
    return newActor;
  } catch (error) {
    console.error('Failed to save actor:', error);
    throw error;
  }
};

const deleteActor = (actorId: string): void => {
  try {
    let actors = getActors();
    actors = actors.filter(actor => actor.id !== actorId);
    localStorage.setItem('myActors', JSON.stringify(actors));
  } catch (error) {
    console.error('Failed to delete actor:', error);
    throw error;
  }
};

// --- ActorForm Component ---
interface ActorFormProps {
  onSave: (newActor: Actor) => void;
  onCancel: () => void;
}

const ActorForm: React.FC<ActorFormProps> = ({ onSave, onCancel }) => {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatar(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !avatar) {
      setError('Please provide a name and upload an avatar.');
      return;
    }
    setError('');
    try {
      const newActor = saveActor({ name, avatar });
      onSave(newActor);
    } catch (err) {
      setError('Failed to save actor. Please try again.');
    }
  };

  return (
    <div className="editor-sub-modal-backdrop">
      <div className="editor-sub-modal-content" style={{ maxWidth: '400px' }}>
        <header className="editor-sub-modal-header">
          <h4>Add New Actor</h4>
          <button className="icon-btn" onClick={onCancel}><XIcon /></button>
        </header>
        <form onSubmit={handleSubmit}>
          <div className="editor-sub-modal-body">
            <div className="form-group">
              <label className="form-label">Actor Name:</label>
              <input
                type="text"
                className="input-field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter actor name"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Avatar:</label>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                style={{ display: 'none' }}
                accept="image/png, image/jpeg"
              />
              {avatar ? (
                <div className="image-preview-container small" style={{width: '128px', height: '128px'}}>
                    <img src={avatar} alt="Avatar preview" className="image-preview" />
                    <button type="button" className="icon-btn btn-remove-image" onClick={() => setAvatar(null)}>
                        <XIcon />
                    </button>
                </div>
              ) : (
                <button type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
                  <UploadIcon /> Upload Avatar
                </button>
              )}
            </div>
            {error && <p className="rcm-body error-text">{error}</p>}
          </div>
          <footer className="editor-sub-modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
            <button type="submit" className="btn btn-primary">Save Actor</button>
          </footer>
        </form>
      </div>
    </div>
  );
};


// --- ActorSelector Component ---
interface ActorSelectorProps {
  actors: Actor[];
  selectedActorId: string | null;
  onSelectActor: (actor: Actor) => void;
  onAddNewActor: () => void;
  onDeleteActor: (actorId: string) => void;
}

const ActorSelector: React.FC<ActorSelectorProps> = ({
  actors,
  selectedActorId,
  onSelectActor,
  onAddNewActor,
  onDeleteActor,
}) => {
  return (
    <div className="actor-selector" style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
      <div className="actors-grid" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))',
          gap: '0.75rem'
      }}>
        {actors.map(actor => (
          <div
            key={actor.id}
            className={`actor-card ${selectedActorId === actor.id ? 'active' : ''}`}
            onClick={() => onSelectActor(actor)}
            style={{
                position: 'relative',
                cursor: 'pointer',
                aspectRatio: '1',
                borderRadius: '0.5rem',
                overflow: 'hidden',
                border: selectedActorId === actor.id ? '2px solid var(--accent-primary)' : '2px solid var(--border-color)',
                transition: 'border-color 0.2s ease',
            }}
          >
            <img src={actor.avatar} alt={actor.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div className="actor-name-overlay" style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)',
                color: 'white',
                padding: '0.75rem 0.25rem 0.25rem',
                fontSize: '0.75rem',
                textAlign: 'center',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
            }}>
              {actor.name}
            </div>
            <button
              className="icon-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm(`Are you sure you want to delete actor "${actor.name}"?`)) {
                    onDeleteActor(actor.id);
                }
              }}
              style={{
                position: 'absolute',
                top: '4px',
                right: '4px',
                backgroundColor: 'rgba(0,0,0,0.6)',
                color: 'white',
                borderRadius: '50%',
                padding: '2px',
                width: '20px',
                height: '20px'
              }}
              title={`Delete ${actor.name}`}
            >
              <XIcon />
            </button>
          </div>
        ))}
        <div 
            className="add-actor-card" 
            onClick={onAddNewActor}
            style={{
                cursor: 'pointer',
                aspectRatio: '1',
                borderRadius: '0.5rem',
                border: '2px dashed var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                transition: 'border-color 0.2s, color 0.2s',
            }}
        >
          <PlusIcon />
          <span style={{fontSize: '0.75rem', marginTop: '0.25rem', textAlign: 'center'}}>Add Actor</span>
        </div>
      </div>
    </div>
  );
};


// Helper to get translated string from i18n object
const getI18n = (i18nString: I18nString, lang: 'en' | 'zh'): string => {
    return i18nString[lang] || i18nString.en;
};

const dataUrlToBlob = (dataUrl: string) => {
    const parts = dataUrl.split(',');
    const mimeType = parts[0].match(/:(.*?);/)?.[1];
    const base64Data = parts[1];
    return { mimeType, data: base64Data };
};

type DetailCategory = {
    name: I18nString;
    options: Record<string, CosplayDetail>;
};

type FreestyleOption = {
    nameKey: TranslationKey;
    prompt: string;
};
type FreestyleSubCategory = Record<string, FreestyleOption>;
type FreestyleCategory = Record<string, FreestyleSubCategory>;
type FreestyleOptionsData = Record<string, FreestyleCategory>;

type FreestyleSelection = {
    type: 'key' | 'custom';
    value: string; // key name or custom prompt
    prompt?: string; // Storing the selected prompt for easy access
};


interface AccordionProps {
    title: React.ReactNode;
    children: React.ReactNode;
    isOpen: boolean;
    onToggle: () => void;
}

const Accordion: React.FC<AccordionProps> = ({ title, children, isOpen, onToggle }) => (
    <div className="accordion-item">
        <button className="accordion-header" onClick={onToggle}>
            <span>{title}</span>
            <ChevronUpIcon style={{ transform: isOpen ? 'rotate(0deg)' : 'rotate(180deg)' }} />
        </button>
        {isOpen && <div className="accordion-content">{children}</div>}
    </div>
);

type CosplayMode = 'human' | 'freestyle_human' | 'freestyle_realistic' | 'freestyle_anthropomorphic';
type RealismEngine = keyof typeof realismEngines;
type ActiveTab = 'warehouse' | 'create';
type AspectRatio = '1:1' | '3:4' | '4:3' | '9:16' | '16:9';

interface SidebarSectionProps {
    title: string;
    children: React.ReactNode;
}

const SidebarSection: React.FC<SidebarSectionProps> = ({ title, children }) => (
    <div className="sidebar-section">
        <h3 className="sidebar-section-title">{title}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {children}
        </div>
    </div>
);

interface RealisticCosplayModalProps {
  onClose: () => void;
  getAiClient: () => Promise<GoogleGenAI | null>;
  onGenerationComplete: (newImage: string) => void;
}

const TransformationStyleModal: React.FC<{
    onClose: () => void;
    currentMode: CosplayMode;
    onSelectMode: (mode: CosplayMode) => void;
}> = ({ onClose, currentMode, onSelectMode }) => {
    const { t } = useLanguage();
    const styles: { key: CosplayMode, labelKey: TranslationKey, descKey: TranslationKey }[] = [
        { key: 'human', labelKey: 'cosplayMode_human', descKey: 'cosplayMode_human_desc' },
        { key: 'freestyle_human', labelKey: 'cosplayMode_freestyle_human', descKey: 'cosplayMode_freestyle_human_desc' },
        { key: 'freestyle_realistic', labelKey: 'cosplayMode_freestyle_realistic', descKey: 'cosplayMode_freestyle_realistic_desc' },
        { key: 'freestyle_anthropomorphic', labelKey: 'cosplayMode_freestyle_anthropomorphic', descKey: 'cosplayMode_freestyle_anthropomorphic_desc' },
    ];

    return (
        <div className="prompt-generator-modal-backdrop" onClick={onClose}>
            <div className="prompt-generator-modal-content" style={{ maxWidth: '550px' }} onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('transformationStyleModalTitle')}</h3>
                    <button className="icon-btn" onClick={onClose} aria-label={t('closeButton')}><XIcon /></button>
                </header>
                <div className="selection-modal-body">
                    {styles.map(({ key, labelKey, descKey }) => (
                        <div key={key} className="radio-button-container" onClick={() => { onSelectMode(key); onClose(); }}>
                            <input type="radio" readOnly checked={currentMode === key} />
                            <label>
                                <strong>{t(labelKey)}</strong>
                                <p>{t(descKey)}</p>
                            </label>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

const RealismEngineModal: React.FC<{
    onClose: () => void;
    currentEngine: RealismEngine;
    onSelectEngine: (engine: RealismEngine) => void;
}> = ({ onClose, currentEngine, onSelectEngine }) => {
    const { t } = useLanguage();

    return (
        <div className="prompt-generator-modal-backdrop" onClick={onClose}>
            <div className="prompt-generator-modal-content" style={{ maxWidth: '550px' }} onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('realismEnhancementEngine')}</h3>
                    <button className="icon-btn" onClick={onClose} aria-label={t('closeButton')}><XIcon /></button>
                </header>
                <div className="selection-modal-body">
                    {(Object.entries(realismEngines) as [RealismEngine, typeof realismEngines[RealismEngine]][]).map(([key, engine]) => (
                        <div key={key} className="radio-button-container" onClick={() => { onSelectEngine(key); onClose(); }}>
                            <input type="radio" readOnly checked={currentEngine === key} />
                            <label>
                                <strong>{t(engine.nameKey)}</strong>
                                <p>{engine.prompt.split('\n')[1]}</p>
                            </label>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

const CategoryOptionSelectionModal: React.FC<{
    onClose: () => void;
    category: DetailCategory;
    onApplySelection: (optionKey: string) => void;
    language: 'en' | 'zh';
}> = ({ onClose, category, onApplySelection, language }) => {
    const { t } = useLanguage();
    return (
        <div className="character-details-modal-backdrop" onClick={onClose}>
            <div className="character-details-modal-content" onClick={e => e.stopPropagation()} style={{maxWidth: '800px', width: '90vw'}}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('categoryDetailTitle', { category: getI18n(category.name, language) })}</h3>
                    <button className="icon-btn" onClick={onClose} aria-label={t('closeButton')}><XIcon /></button>
                </header>
                <div className="character-details-modal-options">
                    <div className="details-options-grid">
                        {Object.entries(category.options).map(([optionKey, option]) => {
                            const typedOption = option as CosplayDetail;
                            return (
                                <div
                                    key={optionKey}
                                    className="details-option-card"
                                    onClick={() => {
                                        onApplySelection(optionKey);
                                        onClose();
                                    }}
                                >
                                    <strong>{getI18n(typedOption, language)}</strong>
                                    <p>{typedOption.prompt}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
                <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                </footer>
            </div>
        </div>
    );
};

export const RealisticCosplayModal: React.FC<RealisticCosplayModalProps> = ({ onClose, getAiClient, onGenerationComplete }) => {
    const { t, language } = useLanguage();

    // Main state
    const [identityLocked, setIdentityLocked] = useState(true);
    const [referenceImage, setReferenceImage] = useState<string | null>(null);
    const [mode, setMode] = useState<CosplayMode>('human');
    const [realismEngine, setRealismEngine] = useState<RealismEngine>('cinematic');
    const [aspectRatio, setAspectRatio] = useState<AspectRatio>('3:4');
    const [activeTab, setActiveTab] = useState<ActiveTab>('warehouse');
    
    // Actor state
    const [actors, setActors] = useState<Actor[]>([]);
    const [selectedActorId, setSelectedActorId] = useState<string | null>(null);
    const [showActorForm, setShowActorForm] = useState(false);

    // Modal visibility state
    const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);
    const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);
    const [isEngineModalOpen, setIsEngineModalOpen] = useState(false);
    const [isViewerOpen, setIsViewerOpen] = useState(false);
    const [isCategoryOptionModalOpen, setIsCategoryOptionModalOpen] = useState(false);
    const [detailingCategoryKey, setDetailingCategoryKey] = useState<string | null>(null);
    const [isDetailsAccordionOpen, setIsDetailsAccordionOpen] = useState(true);


    // Library State
    const [dynamicLibraries, setDynamicLibraries] = useState<Record<string, CosplayLibrary>>({});
    const allLibraries = useMemo(() => ({ ...staticLibraries, ...dynamicLibraries }), [dynamicLibraries]);
    const [selectedLibraryId, setSelectedLibraryId] = useState<string | null>(Object.keys(allLibraries)[0]);
    
    // Character Library State
    const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
    const [characterSelections, setCharacterSelections] = useState<Record<string, string>>({});
    
    // Freestyle State
    const [freestyleSelections, setFreestyleSelections] = useState<{[key: string]: {[key: string]: FreestyleSelection}}>({
        appearance: { hairstyle: { type: 'key', value: 'long_flowing', prompt: freestyleOptions.appearance.hairstyle.long_flowing.prompt } },
        wardrobe: { 
            fullSet: { type: 'key', value: 'scifi_armor', prompt: freestyleOptions.wardrobe.fullSet.scifi_armor.prompt },
            shoes: { type: 'key', value: 'combat_boots', prompt: freestyleOptions.wardrobe.shoes.combat_boots.prompt },
            headwear: { type: 'key', value: 'none', prompt: freestyleOptions.wardrobe.headwear.none.prompt },
        },
        items: {
            weapon: { type: 'key', value: 'none', prompt: freestyleOptions.items.weapon.none.prompt },
            magicTreasure: { type: 'key', value: 'none', prompt: freestyleOptions.items.magicTreasure.none.prompt },
        },
        environment: { 
            scene: { type: 'key', value: 'cyberpunk_city', prompt: freestyleOptions.environment.scene.cyberpunk_city.prompt },
            weather: { type: 'key', value: 'light_rain', prompt: freestyleOptions.environment.weather.light_rain.prompt }, 
            time: { type: 'key', value: 'midnight', prompt: freestyleOptions.environment.time.midnight.prompt }
        },
        action: { 
            pose: { type: 'key', value: 'heroic_stance', prompt: freestyleOptions.action.pose.heroic_stance.prompt },
            ultimate: { type: 'key', value: 'none', prompt: freestyleOptions.action.ultimate.none.prompt }
        },
    });
    const [openAccordion, setOpenAccordion] = useState<string>('wardrobe');
    
    // Generation state
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [modalImageResult, setModalImageResult] = useState<string | null>(null);

    // Load actors on mount
    useEffect(() => {
        setActors(getActors());
    }, []);
    
    const handleSelectActor = (actor: Actor) => {
        setReferenceImage(actor.avatar);
        setSelectedActorId(actor.id);
    };

    const handleDeleteActor = (actorId: string) => {
        deleteActor(actorId);
        const updatedActors = actors.filter(a => a.id !== actorId);
        setActors(updatedActors);
        if (selectedActorId === actorId) {
            setReferenceImage(null);
            setSelectedActorId(null);
        }
    };

    const handleSaveActor = (newActor: Actor) => {
        const updatedActors = [...actors, newActor];
        setActors(updatedActors);
        setShowActorForm(false);
        // Automatically select the new actor
        handleSelectActor(newActor);
    };


    const selectedLibrary = useMemo(() => selectedLibraryId ? allLibraries[selectedLibraryId] : null, [selectedLibraryId, allLibraries]);
    const selectedCharacter = useMemo(() => selectedLibrary && selectedCharacterId ? selectedLibrary.characters[selectedCharacterId] : null, [selectedLibrary, selectedCharacterId]);

    // Reset character selections when character changes, defaulting action to match reference
    useEffect(() => {
        if (selectedCharacter) {
            const defaultSelections = {};
            Object.keys(selectedCharacter.details).forEach(categoryKey => {
                const options = selectedCharacter.details[categoryKey].options;
                let defaultOptionKey = Object.keys(options)[0];
                if (categoryKey === 'actions' && 'match_reference' in options) {
                    defaultOptionKey = 'match_reference';
                } else if ('none' in options) {
                    defaultOptionKey = 'none';
                }
                defaultSelections[categoryKey] = defaultOptionKey;
            });
            setCharacterSelections(defaultSelections);
            setIsDetailsAccordionOpen(true); // Open the details when a character is selected
        } else {
            setCharacterSelections({});
        }
    }, [selectedCharacter]);
    
    // Reset selected character if library changes
    useEffect(() => {
        setSelectedCharacterId(null);
    }, [selectedLibraryId]);


    const buildPrompt = (): string => {
        if (referenceImage && identityLocked) {
            const masterPhotoshootDirective = `
**MASTER PHOTOSHOOT_DIRECTIVE: ABSOLUTE PHOTOREALISM**
**Primary Objective:** The final output is NOT a drawing... It is a raw, ultra-realistic photograph.
- **Camera & Lens:** Emulate a Canon EOS 5D Mark IV, with an 85mm f/1.2L lens...
- **Lighting:** Implement professional, cinematic lighting...
- **Materials & Textures:** PBR. Hyper-realistic skin, fabric with visible weave...
- **STYLISTIC RULE (NON-NEGOTIABLE):** The output MUST be a photograph.
`;
            const genderPreservationDirective = `
**CRITICAL GENDER PRESERVATION RULE (NON-NEGOTIABLE):** The gender of the person in the reference photo is the TRUE GENDER... Do NOT change the subject's gender.
`;
            let primaryObjectiveDirective;
            if (mode === 'human' && selectedCharacter) {
                 primaryObjectiveDirective = `
**PRIMARY OBJECTIVE & SUBJECT DEFINITION (ABSOLUTE & NON-NEGOTIABLE):**
The subject of this photoshoot is the person in the provided reference photo.
You are **NOT** generating a picture of ${getI18n(selectedCharacter.name, language)}.
You **ARE** generating a picture of the **specific person from the photo**, but they are dressed in a ${getI18n(selectedCharacter.name, language)} costume.
You **MUST** perfectly preserve the reference person's face, facial features, and identity.
`;
            } else {
                 primaryObjectiveDirective = `
**PRIMARY DIRECTIVE: IDENTITY PRESERVATION (NON-NEGOTIABLE)**
The "subject" is the person from the provided reference photo. Their exact face, facial features, and identity MUST be perfectly preserved.
`;
            }

            const photoshootDetails: string[] = [];
            if (mode === 'human' && selectedCharacter) {
                Object.entries(characterSelections).forEach(([categoryKey, optionKey]) => {
                    const category = selectedCharacter.details[categoryKey];
                    const option = category?.options[optionKey];
                    if (option?.prompt) {
                         photoshootDetails.push(`- **${getI18n(category.name, language)}:** ${option.prompt}`);
                    } else if (optionKey === 'match_reference' && categoryKey === 'actions') {
                        photoshootDetails.push(`- **Action/Pose:** CRITICAL: The subject's pose and body language MUST exactly match the pose shown in the provided reference photo. Replicate it precisely.`);
                    }
                });
            }
            
            const photoshootDetailsString = `**PHOTOSHOOT DETAILS:**\n${photoshootDetails.join('\n')}`;
            const avoidDirective = `\n**AVOID (NON-NEGOTIABLE):** Strictly avoid... deformed, distorted...`;
            return [masterPhotoshootDirective, genderPreservationDirective, primaryObjectiveDirective, photoshootDetailsString, avoidDirective].join('\n\n');
        } else {
            let creativeTheme = "";
            if (mode === 'human' && selectedCharacter) {
                 Object.entries(characterSelections).forEach(([categoryKey, optionKey]) => {
                    const option = selectedCharacter.details[categoryKey]?.options[optionKey];
                    if(option?.prompt) creativeTheme += option.prompt + "\n";
                });
            } else {
                 Object.values(freestyleSelections).forEach(category => {
                     Object.values(category).forEach(selection => {
                         if(selection.prompt) creativeTheme += selection.prompt + "\n";
                     });
                 });
            }
            const styleInstruction = realismEngines[realismEngine].prompt;
            return `**STYLE GUIDE (Absolute Priority):**\n${styleInstruction}\n\n**CREATIVE THEME (Content and Subject):**\n${creativeTheme.trim()}`;
        }
    };


    const handleGenerate = async () => {
        setIsLoading(true);
        setError(null);
        setModalImageResult(null);
        
        const prompt = buildPrompt();

        try {
            const genAI = await getAiClient();
            if (!genAI) throw new Error("AI Client not available.");

            if (referenceImage && identityLocked) {
                const { mimeType, data } = dataUrlToBlob(referenceImage);
                if (!mimeType || !data) throw new Error("Invalid reference image.");

                const imagePart = { inlineData: { mimeType, data } };
                
                const response = await genAI.models.generateContent({
                    model: 'gemini-2.5-flash-image',
                    contents: { parts: [imagePart, { text: prompt }] },
                    config: {
                        responseModalities: [Modality.IMAGE, Modality.TEXT],
                    },
                });

                const imageResponsePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
                if (imageResponsePart?.inlineData) {
                    const imageUrl = `data:${imageResponsePart.inlineData.mimeType};base64,${imageResponsePart.inlineData.data}`;
                    setModalImageResult(imageUrl);
                } else {
                    throw new Error(response.text || "AI failed to return an image.");
                }
            } else { // Text-to-image
                const response = await genAI.models.generateImages({
                    model: 'imagen-4.0-generate-001',
                    prompt,
                    config: {
                        numberOfImages: 1,
                        aspectRatio: aspectRatio,
                        outputMimeType: 'image/png'
                    }
                });
                const imageUrl = `data:image/png;base64,${response.generatedImages[0].image.imageBytes}`;
                setModalImageResult(imageUrl);
            }
        } catch (err) {
            console.error("Error generating cosplay image:", err);
            setError((err as Error).message || "An unknown error occurred.");
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleApplyAndClose = () => {
        if (modalImageResult) {
            onGenerationComplete(modalImageResult);
        }
    };
    
    const isGenerateDisabled = isLoading || (identityLocked && !referenceImage) || (mode === 'human' && !selectedCharacter);

    const handleOpenCategory = (categoryKey: string) => {
        setDetailingCategoryKey(categoryKey);
        setIsCategoryOptionModalOpen(true);
    };


    const renderSidebar = () => (
        <div className="rcm-sidebar">
            <SidebarSection title={t('identityPreservation')}>
                <div className={`toggle-switch`}>
                    <button className={identityLocked ? 'active' : ''} onClick={() => setIdentityLocked(true)}>
                        <LockIcon /> {t('locked')}
                    </button>
                    <button className={!identityLocked ? 'active' : ''} onClick={() => setIdentityLocked(false)}>
                        {t('unlocked')}
                    </button>
                </div>
                <p className="form-hint">{t(identityLocked ? 'lockedDescription' : 'unlockedDescription')}</p>
                {identityLocked && (
                    <div style={{ marginTop: '0.5rem' }}>
                        <ActorSelector
                            actors={actors}
                            selectedActorId={selectedActorId}
                            onSelectActor={handleSelectActor}
                            onAddNewActor={() => setShowActorForm(true)}
                            onDeleteActor={handleDeleteActor}
                        />
                    </div>
                )}
            </SidebarSection>
            
            <SidebarSection title={t('transformationStyle')}>
                 <button className="rcm-display-button" onClick={() => setIsStyleModalOpen(true)}>
                    <div>
                        <strong>{t(`cosplayMode_${mode}` as TranslationKey)}</strong>
                        <p>{t(`cosplayMode_${mode}_desc` as TranslationKey)}</p>
                    </div>
                    <span>{t('changeButton')}</span>
                 </button>
            </SidebarSection>

             <SidebarSection title={t('realismEnhancementEngine')}>
                <button className="rcm-display-button" onClick={() => setIsEngineModalOpen(true)}>
                    <div>
                        <strong>{t(realismEngines[realismEngine].nameKey)}</strong>
                    </div>
                    <span>{t('changeButton')}</span>
                </button>
            </SidebarSection>

             <SidebarSection title={t('aspectRatioLabel')}>
                 <div className="aspect-ratio-selector">
                    {(['1:1', '3:4', '4:3', '9:16', '16:9'] as AspectRatio[]).map(ratio => (
                        <button 
                            key={ratio}
                            className={`aspect-ratio-btn ${aspectRatio === ratio ? 'active' : ''}`}
                            onClick={() => setAspectRatio(ratio)}
                            disabled={identityLocked && !!referenceImage}
                            title={(identityLocked && !!referenceImage) ? "Aspect ratio is determined by the reference image when identity is locked." : ""}
                        >
                            {ratio}
                        </button>
                    ))}
                </div>
            </SidebarSection>
        </div>
    );

    const renderCharacterSelector = () => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="rcm-character-selectors">
                <div className="form-group">
                    <label className="form-label">{t('selectLibrary')}</label>
                    <select className="select-field" value={selectedLibraryId || ''} onChange={e => setSelectedLibraryId(e.target.value)}>
                        {(Object.entries(allLibraries) as [string, CosplayLibrary][]).map(([id, lib]) => (
                            <option key={id} value={id}>{getI18n(lib.name, language)}</option>
                        ))}
                    </select>
                </div>
                <div className="form-group">
                    <label className="form-label">{t('selectCharacter')}</label>
                    <select className="select-field" value={selectedCharacterId || ''} onChange={e => setSelectedCharacterId(e.target.value)} disabled={!selectedLibrary}>
                        <option value="" disabled>{selectedLibrary ? t('selectCharacter') : t('noLibrarySelected')}</option>
                        {selectedLibrary && (Object.entries(selectedLibrary.characters) as [string, CosplayCharacter][]).map(([id, char]) => (
                            <option key={id} value={id}>{getI18n(char.name, language)}</option>
                        ))}
                    </select>
                </div>
            </div>

            {selectedCharacter ? (
                 <Accordion
                    title={t('characterDetails')}
                    isOpen={isDetailsAccordionOpen}
                    onToggle={() => setIsDetailsAccordionOpen(!isDetailsAccordionOpen)}
                >
                    <div className="details-options-grid">
                        {Object.entries(selectedCharacter.details).map(([key, category]) => {
                            const typedCategory = category as DetailCategory;
                            const selectedOptionKey = characterSelections[key];
                            const selectedOption = typedCategory.options[selectedOptionKey];
                            return (
                                <button key={key} className="rcm-display-button" onClick={() => handleOpenCategory(key)}>
                                    <div>
                                        <strong>{getI18n(typedCategory.name, language)}</strong>
                                        {selectedOption && <p>{getI18n(selectedOption, language)}</p>}
                                    </div>
                                    <span>{t('changeButton')}</span>
                                </button>
                            );
                        })}
                    </div>
                </Accordion>
            ) : <div className="form-group"><label className="form-label">{t('characterDetails')}</label><div className="input-field" style={{color: 'var(--text-secondary)', cursor: 'not-allowed', display: 'flex', alignItems: 'center'}}>{t('noCharacterSelected')}</div></div>}
        </div>
    );
    
    const renderFreestyleCustomizer = () => {
        // This component is getting too large. The generation logic for freestyle ideas can be simplified for now.
        const handleCustomChange = (category, subCategory, value) => {
             setFreestyleSelections(p => ({...p, [category]: {...p[category], [subCategory]: {type: 'custom', value, prompt: value}}}));
        }
        const handleKeyChange = (category, subCategory, key) => {
            const prompt = (freestyleOptions as FreestyleOptionsData)[category]?.[subCategory]?.[key]?.prompt || "";
            setFreestyleSelections(p => ({...p, [category]: {...p[category], [subCategory]: {type: 'key', value: key, prompt}}}));
        }

        return (
            <div className="rcm-freestyle-customizer">
                {(Object.keys(freestyleOptions) as Array<keyof typeof freestyleOptions>).map((categoryKey) => (
                    <Accordion
                        key={categoryKey}
                        title={t(`accordion${categoryKey.charAt(0).toUpperCase() + categoryKey.slice(1)}` as TranslationKey)}
                        isOpen={openAccordion === categoryKey}
                        onToggle={() => setOpenAccordion(openAccordion === categoryKey ? '' : categoryKey)}
                    >
                        {(Object.keys(freestyleOptions[categoryKey]) as Array<keyof typeof freestyleOptions[typeof categoryKey]>).map((subCategoryKey) => {
                           const currentSelection = freestyleSelections[categoryKey]?.[subCategoryKey] || { type: 'key', value: 'none' };
                           const subCategoryData = freestyleOptions[categoryKey][subCategoryKey];
                           const translationKey = `freestyleCat_${subCategoryKey}` as TranslationKey;
                           
                           return (
                            <div key={subCategoryKey} className="form-group compact">
                                <label className="form-label">{t(translationKey)}</label>
                                 <select 
                                    className="select-field" 
                                    value={currentSelection.type === 'key' ? currentSelection.value : 'custom'}
                                    onChange={(e) => {
                                        if(e.target.value === 'custom') {
                                            handleCustomChange(categoryKey, subCategoryKey, '')
                                        } else {
                                            handleKeyChange(categoryKey, subCategoryKey, e.target.value);
                                        }
                                    }}
                                >
                                    {(Object.entries(subCategoryData) as [string, FreestyleOption][]).map(([optionKey, optionData]) => (
                                        <option key={optionKey} value={optionKey}>{t(optionData.nameKey)}</option>
                                    ))}
                                    <option value="custom">{t('freestyle_custom')}</option>
                                </select>

                                {currentSelection.type === 'custom' && (
                                    <div style={{display: 'flex', gap: '0.5rem', marginTop: '0.5rem'}}>
                                        <textarea
                                            className="textarea-field"
                                            rows={2}
                                            value={currentSelection.value}
                                            onChange={(e) => handleCustomChange(categoryKey, subCategoryKey, e.target.value)}
                                            placeholder={`Describe the ${subCategoryKey}...`}
                                        />
                                    </div>
                                )}
                            </div>
                        )})}
                    </Accordion>
                ))}
            </div>
        );
    }
    

    const renderMainPanel = () => {
        if (mode !== 'human') {
            return <div className="modal-tab-pane">{renderFreestyleCustomizer()}</div>;
        }
        return (
            <>
                <div className="modal-tabs">
                    <button className={`modal-tab ${activeTab === 'warehouse' ? 'active' : ''}`} onClick={() => setActiveTab('warehouse')}>{t('characterWarehouse')}</button>
                    <button className={`modal-tab ${activeTab === 'create' ? 'active' : ''}`} onClick={() => setActiveTab('create')}>{t('createNewCharacter')}</button>
                </div>
                <div className="modal-tab-content">
                    {activeTab === 'warehouse' && <div className="modal-tab-pane">{renderCharacterSelector()}</div>}
                    {activeTab === 'create' && <div className="modal-tab-pane"><CharacterCreationPanel onOpenModal={() => setIsLibraryModalOpen(true)} /></div>}
                </div>
            </>
        );
    }
    
    const renderResultPanel = () => (
        <div className="rcm-result-panel">
            {isLoading ? (
                <LoadingSpinner />
            ) : error ? (
                 <span style={{ color: '#f87171', padding: '1rem', textAlign: 'center' }}>
                    <strong>Error:</strong> {error}
                </span>
            ) : modalImageResult ? (
                <img 
                    src={modalImageResult} 
                    alt="Generated Cosplay" 
                    className="rcm-generated-image"
                    onClick={() => setIsViewerOpen(true)}
                />
            ) : (
                <p className="placeholder-text">{t('imageResultPlaceholder')}</p>
            )}
        </div>
    );

    return (
        <div className="prompt-generator-modal-backdrop">
            <div className="realistic-cosplay-modal-content">
                <header className="prompt-generator-modal-header">
                    <h3>{t('realisticCosplayTitle')}</h3>
                    <button className="icon-btn" onClick={onClose} aria-label={t('closeButton')}><XIcon /></button>
                </header>

                <div className="rcm-body">
                    {renderSidebar()}
                    <main className="rcm-main">
                        {renderMainPanel()}
                    </main>
                    {renderResultPanel()}
                </div>
                
                <footer className="prompt-generator-modal-footer">
                    {error && <p className="error-text">{error}</p>}
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                    <button className="btn btn-secondary" onClick={handleGenerate} disabled={isGenerateDisabled}>
                        {isLoading ? t('generatingButton') : t('generateButton')}
                    </button>
                     <button className="btn btn-primary" onClick={handleApplyAndClose} disabled={!modalImageResult || isLoading}>
                        {t('applyButton')}
                    </button>
                </footer>
            </div>

            {showActorForm && (
                <ActorForm
                    onSave={handleSaveActor}
                    onCancel={() => setShowActorForm(false)}
                />
            )}

            {isViewerOpen && modalImageResult && (
                <ImageModal
                    imageUrl={modalImageResult}
                    onClose={() => setIsViewerOpen(false)}
                />
            )}
            
            {isCategoryOptionModalOpen && selectedCharacter && detailingCategoryKey && (
                <CategoryOptionSelectionModal
                    onClose={() => setIsCategoryOptionModalOpen(false)}
                    language={language}
                    category={selectedCharacter.details[detailingCategoryKey]}
                    onApplySelection={(optionKey) => {
                        setCharacterSelections(prev => ({...prev, [detailingCategoryKey]: optionKey}));
                    }}
                />
            )}


            {isLibraryModalOpen && (
                <CharacterLibraryModal
                    onClose={() => setIsLibraryModalOpen(false)}
                    getAiClient={getAiClient}
                    onLibraryCreated={(newId, newLibrary) => {
                        setDynamicLibraries(prev => ({ ...prev, [newId]: newLibrary }));
                        setSelectedLibraryId(newId);
                        setActiveTab('warehouse');
                        setIsLibraryModalOpen(false);
                    }}
                />
            )}
            {isStyleModalOpen && (
                <TransformationStyleModal
                    onClose={() => setIsStyleModalOpen(false)}
                    currentMode={mode}
                    onSelectMode={(newMode) => setMode(newMode as CosplayMode)}
                />
            )}
            {isEngineModalOpen && (
                <RealismEngineModal
                    onClose={() => setIsEngineModalOpen(false)}
                    currentEngine={realismEngine}
                    onSelectEngine={(newEngine) => setRealismEngine(newEngine as RealismEngine)}
                />
            )}
        </div>
    );
};

interface CharacterCreationPanelProps {
  onOpenModal: () => void;
}

const CharacterCreationPanel: React.FC<CharacterCreationPanelProps> = ({ onOpenModal }) => {
    const { t } = useLanguage();
    return (
        <div style={{ textAlign: 'center', margin: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center' }}>
            <UsersIcon />
            <h3>{t('createNewLibrary')}</h3>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '400px' }}>
                {t('libraryInstructions')}
            </p>
            <button className="btn btn-primary" onClick={onOpenModal}>{t('launchButton')}</button>
        </div>
    );
};

interface CharacterLibraryModalProps {
  onClose: () => void;
  getAiClient: () => Promise<GoogleGenAI | null>;
  onLibraryCreated: (newId: string, newLibrary: CosplayLibrary) => void;
}

const CharacterLibraryModal: React.FC<CharacterLibraryModalProps> = ({ onClose, getAiClient, onLibraryCreated }) => {
    const { t } = useLanguage();
    const [theme, setTheme] = useState('');
    const [numChars, setNumChars] = useState(3);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [progressMessage, setProgressMessage] = useState('');

    const handleGenerate = async () => {
        if (!theme) return;
        setIsLoading(true);
        setError('');
        setProgressMessage('Generating character list...');

        try {
            const genAI = await getAiClient();
            if (!genAI) throw new Error("AI Client not available.");
            const { Type } = await import('@google/genai');
            const i18nSchema = { type: Type.OBJECT, properties: { en: { type: Type.STRING }, zh: { type: Type.STRING } }, required: ['en', 'zh'] };

            // Step 1: Generate character list
            const characterListPrompt = `You are an expert in pop culture, movies, anime, and video games. Based on the theme "${theme}", generate a list of ${numChars} famous characters. For each character, provide a unique lowercase_snake_case string 'id', a 'name' object with 'en' and 'zh' translations, and a 'keywords' string.`;
            const characterListSchema = {
                type: Type.OBJECT,
                properties: {
                    characters: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                id: { type: Type.STRING },
                                name: i18nSchema,
                                keywords: { type: Type.STRING }
                            },
                            required: ['id', 'name', 'keywords']
                        }
                    }
                },
                required: ['characters']
            };
            
            const listResponse = await genAI.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: characterListPrompt,
                config: { responseMimeType: "application/json", responseSchema: characterListSchema },
            });

            const characterListResult = JSON.parse(listResponse.text);
            const charactersToDetail: { id: string, name: I18nString, keywords: string }[] = characterListResult.characters || [];

            if (charactersToDetail.length === 0) throw new Error("AI failed to generate a character list.");

            // Step 2: Generate details for each character sequentially
            const finalCharacters = {};

            for (let i = 0; i < charactersToDetail.length; i++) {
                const char = charactersToDetail[i];
                setProgressMessage(`Creating details for ${char.name.en} (${i + 1}/${charactersToDetail.length})...`);

                const detailPrompt = `You are a creative expert on the character "${char.name.en}" from "${theme}".
Your task is to generate extensive, creative, and lore-accurate details for this character.
The entire response MUST be a single valid JSON object that strictly matches the provided schema.

**Preset Categories:**
You MUST generate the following eight categories: 'outfits', 'appearance', 'actions', 'scenes', 'weapons', 'accessories', 'magic_and_abilities', 'mounts_and_vehicles'.

**Content Requirements:**
For EACH of the eight categories, generate at least 20 creative, iconic, and detailed options. Each option must have:
- 'id': A unique lowercase_snake_case string ID.
- 'en': A short, user-facing label in English.
- 'zh': The same label translated into Chinese.
- 'prompt': A detailed, creative prompt fragment for an image generation AI.`;

                const optionSchema = {
                    type: Type.OBJECT,
                    properties: {
                        id: { type: Type.STRING },
                        en: { type: Type.STRING },
                        zh: { type: Type.STRING },
                        prompt: { type: Type.STRING }
                    },
                    required: ['id', 'en', 'zh', 'prompt']
                };
    
                const categorySchema = {
                    type: Type.OBJECT,
                    properties: {
                        name: i18nSchema,
                        options: { 
                            type: Type.ARRAY,
                            items: optionSchema
                        }
                    },
                    required: ['name', 'options']
                };

                const detailSchema = {
                    type: Type.OBJECT,
                    properties: {
                        details: {
                            type: Type.OBJECT,
                            properties: {
                                outfits: categorySchema,
                                appearance: categorySchema,
                                actions: categorySchema,
                                scenes: categorySchema,
                                weapons: categorySchema,
                                accessories: categorySchema,
                                magic_and_abilities: categorySchema,
                                mounts_and_vehicles: categorySchema,
                            },
                            required: ['outfits', 'appearance', 'actions', 'scenes', 'weapons', 'accessories', 'magic_and_abilities', 'mounts_and_vehicles']
                        }
                    },
                    required: ['details']
                };

                const detailResponse = await genAI.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: detailPrompt,
                    config: { responseMimeType: "application/json", responseSchema: detailSchema },
                });
                
                const detailResult = JSON.parse(detailResponse.text);

                // Re-structure the received details to match the app's expected format
                const transformedDetails = {};
                if (detailResult.details) {
                    for (const categoryKey in detailResult.details) {
                        const category = detailResult.details[categoryKey];
                        const optionsArray = Array.isArray(category.options) ? category.options : [];
                        const optionsObject = optionsArray.reduce((optAcc, option) => {
                            const { id, ...rest } = option;
                            if (id) {
                                optAcc[id] = rest;
                            }
                            return optAcc;
                        }, {});
                        
                        transformedDetails[categoryKey] = {
                            name: category.name,
                            options: optionsObject
                        };
                    }
                }

                finalCharacters[char.id] = {
                    name: char.name,
                    keywords: char.keywords,
                    details: transformedDetails
                };
            }
            
            // Step 3: Assemble final library
            const newLibrary: CosplayLibrary = {
                name: { en: theme, zh: theme },
                characters: finalCharacters
            };

            const newId = `dynamic_${theme.replace(/\s+/g, '_').toLowerCase()}_${Date.now()}`;
            onLibraryCreated(newId, newLibrary);

        } catch (err) {
            console.error(err);
            setError((err as Error).message || "Failed to generate library.");
        } finally {
            setIsLoading(false);
            setProgressMessage('');
        }
    };

    return (
        <div className="prompt-generator-modal-backdrop">
            <div className="prompt-generator-modal-content" style={{ maxWidth: '500px' }}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('createNewLibrary')}</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="prompt-generator-modal-body">
                    {isLoading ? (
                         <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                            <LoadingSpinner />
                            <p>{progressMessage || t('creatingLibrary')}</p>
                         </div>
                    ) : (
                        <>
                            <div className="form-group">
                                <label className="form-label">{t('libraryTheme')}</label>
                                <input
                                    type="text"
                                    className="input-field"
                                    value={theme}
                                    onChange={(e) => setTheme(e.target.value)}
                                    placeholder={t('libraryTheme')}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">{t('numberOfCharacters')}</label>
                                <input
                                    type="number"
                                    className="input-field"
                                    value={numChars}
                                    onChange={(e) => setNumChars(parseInt(e.target.value, 10))}
                                    min="1"
                                    max="10"
                                />
                            </div>
                            {error && <p style={{ color: '#f87171' }}>{error}</p>}
                        </>
                    )}
                </div>
                <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-secondary" onClick={onClose} disabled={isLoading}>{t('closeButton')}</button>
                    <button className="btn btn-primary" onClick={handleGenerate} disabled={isLoading || !theme}>
                        {isLoading ? t('creatingLibrary') : t('generateLibraryButton')}
                    </button>
                </footer>
            </div>
        </div>
    );
};
