import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  PaperPlaneIcon,
  LockIcon,
  UploadIcon,
  SparklesIcon,
  ChevronUpIcon,
  CheckIcon,
  XIcon,
  DownloadIcon,
  PlusIcon,
  MinusIcon,
  Wand2Icon,
  UsersIcon,
  FilmIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  VideoIcon,
  DreamTypewriterIcon,
  MagicWandIcon,
  MountainIcon,
  TrashIcon,
  ImageIcon,
  AspectRatioIcon,
  JsonIcon,
  BookOpenIcon,
  CopyIcon
} from './IconComponents';
import { useLanguage } from '../context/LanguageContext';
import { TranslationKey } from '../data/translations';
import LoadingSpinner from './LoadingSpinner';
import { GeneratedPreset } from '../types';
import { GoogleGenAI, Modality } from '@google/genai';
import { parseGIF, decompressFrames } from 'gifuct-js';

const preprocessImageForSafety = (dataUrl: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                return reject(new Error('Could not get canvas context.'));
            }

            // 1. Add a small border
            const borderSize = 10;
            canvas.width = img.width + borderSize * 2;
            canvas.height = img.height + borderSize * 2;

            // Fill with a neutral color
            ctx.fillStyle = '#101010';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Draw original image in the center
            ctx.drawImage(img, borderSize, borderSize);

            // 2. Apply subtle pixel perturbation
            try {
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imageData.data;
                for (let i = 0; i < data.length; i += 4) {
                    const perturbation = Math.floor(Math.random() * 11) - 5;
                    data[i] = Math.max(0, Math.min(255, data[i] + perturbation));
                    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + perturbation));
                    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + perturbation));
                }
                ctx.putImageData(imageData, 0, 0);
            } catch (e) {
                console.warn("Could not apply pixel perturbation:", e);
            }

            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => {
            reject(new Error("Failed to load image for preprocessing."));
        };
        img.src = dataUrl;
    });
};

const dataUrlToBlob = (dataUrl: string) => {
    if (!dataUrl) return { mimeType: null, data: null };
    const parts = dataUrl.split(',');
    if (parts.length < 2) return { mimeType: null, data: null };
    const mimeType = parts[0].match(/:(.*?);/)?.[1];
    const base64Data = parts[1];
    return { mimeType, data: base64Data };
};

const MASK_COLORS = [
    { hex: '#FF1493', name: 'deep pink' }, { hex: '#00FF00', name: 'lime green' },
    { hex: '#00BFFF', name: 'deep sky blue' }, { hex: '#FFD700', name: 'gold' },
    { hex: '#FF4500', name: 'orange red' }, { hex: '#9400D3', name: 'dark violet' },
    { hex: '#00FFFF', name: 'cyan' }, { hex: '#ADFF2F', name: 'green yellow' }
];

type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';

const AspectRatioButtons = ({ value, onChange, disabled, className = '' }) => {
    const ratios: AspectRatio[] = ['16:9', '1:1', '9:16', '4:3', '3:4'];
    return (
        <div className={`aspect-ratio-selector ${className}`}>
            {ratios.map(ratio => (
                <button
                    key={ratio}
                    className={`aspect-ratio-btn ${value === ratio ? 'active' : ''}`}
                    onClick={(e) => { e.stopPropagation(); onChange(ratio); }}
                    disabled={disabled}
                >
                    {ratio}
                </button>
            ))}
        </div>
    );
};


interface CardProps {
  title: string;
  topRightAccessory?: React.ReactNode;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  onHeaderClick?: () => void;
  titleAccessory?: React.ReactNode;
}

const Card: React.FC<CardProps> = ({ title, topRightAccessory, children, style, className, onHeaderClick, titleAccessory }) => (
  <section className={`card ${className || ''}`} style={style}>
    <div className="card-header" onClick={onHeaderClick} style={onHeaderClick ? { cursor: 'pointer' } : {}}>
      <div className="card-title-container">
        <h2 className="card-title">{title}</h2>
        {titleAccessory}
      </div>
      {topRightAccessory && <div className="card-header-actions">{topRightAccessory}</div>}
    </div>
    {children}
  </section>
);


interface SliderProps {
  label: string;
  value: number;
  setValue: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}

const Slider: React.FC<SliderProps> = ({ label, value, setValue, min = 1, max = 10, step = 1 }) => (
  <div className="slider-container">
    <div className="slider-header">
      <span className="slider-label">{label}</span>
      <span className="slider-value">{step < 1 ? value.toFixed(1) : value}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => setValue(Number(e.target.value))}
      aria-label={label}
    />
  </div>
);

// FIX: Define SidebarSection component for use in modals within this file.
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

interface Result {
  title: string;
  description: string;
}

export const AIConceptFinderPanel = ({ topic, setTopic, numConcepts, setNumConcepts, mainPrompt, setMainPrompt, getAiClient }) => {
  const { t } = useLanguage();
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [concepts, setConcepts] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isMerging, setIsMerging] = useState(false);

  const handleGenerateConcepts = async () => {
    if (!topic || isLoading) return;
    setIsLoading(true);
    setConcepts([]);
    setError(null);

    try {
      const aiClient = await getAiClient();
      if (!aiClient) {
        throw new Error("AI Client not available. Check API Key.");
      }
      
      const { Type } = await import('@google/genai');
      
      const prompt = `Generate ${numConcepts} creative cosplay concepts based on the topic: "${topic}". For each concept, provide a short, catchy title and a detailed one-paragraph description.`;
      const response = await aiClient.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              concepts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ['title', 'description']
                }
              }
            },
            required: ['concepts']
          },
        },
      });

      const result = JSON.parse(response.text);
      setConcepts(result.concepts || []);
    } catch (error) {
      console.error("Error generating concepts:", error);
      setError((error as Error).message || 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadConcept = async (description: string) => {
    if (isMerging) return;

    if (!mainPrompt.trim()) {
        setMainPrompt(description);
        return;
    }

    setIsMerging(true);
    try {
        const aiClient = await getAiClient();
        if (!aiClient) {
            throw new Error("AI Client not available.");
        }
        
        const mergePrompt = `You are a prompt engineering assistant. Your task is to creatively combine a base prompt with a new concept. Rewrite the base prompt to naturally incorporate the new concept, creating a single, cohesive, and detailed new prompt.

Base Prompt: "${mainPrompt}"

New Concept to Integrate: "${description}"

Return ONLY the final, merged prompt. Do not add any extra commentary.`;

        const response = await aiClient.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: mergePrompt,
        });
        
        setMainPrompt(response.text.trim());

    } catch (err) {
        console.error("Error merging concept prompt:", err);
    } finally {
        setIsMerging(false);
    }
  };


  return (
    <Card
      title={t('aiConceptFinderTitle')}
      onHeaderClick={() => setIsCollapsed(!isCollapsed)}
      topRightAccessory={
        <button className="icon-btn" aria-expanded={!isCollapsed}>
          <ChevronUpIcon style={{ transform: isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)' }} />
        </button>
      }
    >
      {!isCollapsed && (
        <>
          <div className="form-group">
            <input
              type="text"
              className="input-field"
              placeholder={t('topicPlaceholder')}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>
          <Slider label={t('numConceptsLabel')} value={numConcepts} setValue={setNumConcepts} />
          <button className="btn btn-primary" onClick={handleGenerateConcepts} disabled={isLoading || !topic}>
            <PaperPlaneIcon />
            {isLoading ? t('generatingButton') : t('generateConceptsButton')}
          </button>
          {isLoading && <LoadingSpinner />}
          {error && (
            <div style={{ color: '#f87171', marginTop: '1rem', background: 'rgba(248, 113, 113, 0.1)', border: '1px solid #f87171', borderRadius: '0.5rem', padding: '0.75rem' }}>
              <strong>Error:</strong> {error}
            </div>
          )}
          {!isLoading && concepts.length > 0 && (
            <div className="results-list">
              {concepts.map((concept, index) => (
                <div key={index} className="result-item">
                  <div className="result-item-header">
                    <h4 className="result-item-title">{concept.title}</h4>
                    <button className="btn btn-tertiary btn-load" onClick={() => handleLoadConcept(concept.description)} disabled={isMerging}>
                      {isMerging ? t('generatingButton') : t('loadButton')}
                    </button>
                  </div>
                  <p className="result-item-description">{concept.description}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
};

export const AICharacterGeneratorPanel = ({ character, setCharacter, numVersions, setNumVersions, mainPrompt, setMainPrompt, getAiClient }) => {
  const { t } = useLanguage();
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [versions, setVersions] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isMerging, setIsMerging] = useState(false);

  const handleGenerateCharacters = async () => {
    if (!character || isLoading) return;
    setIsLoading(true);
    setVersions([]);
    setError(null);

    try {
      const aiClient = await getAiClient();
      if (!aiClient) {
          throw new Error("AI Client not available. Check API Key.");
      }
      const { Type } = await import('@google/genai');

      const prompt = `Generate ${numVersions} different character versions based on: "${character}". For each version, provide a short title and a detailed description.`;
      const response = await aiClient.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              versions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ['title', 'description']
                }
              }
            },
            required: ['versions']
          },
        },
      });

      const result = JSON.parse(response.text);
      setVersions(result.versions || []);
    } catch (error) {
      console.error("Error generating characters:", error);
      setError((error as Error).message || 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleLoadCharacter = async (description: string) => {
    if (isMerging) return;

    if (!mainPrompt.trim()) {
        setMainPrompt(description);
        return;
    }

    setIsMerging(true);
    try {
        const aiClient = await getAiClient();
        if (!aiClient) {
            throw new Error("AI Client not available.");
        }
        
        const mergePrompt = `You are a prompt engineering assistant. Your task is to creatively combine a base scene or concept with a new character description. Rewrite the base prompt to naturally incorporate the character, creating a single, cohesive, and detailed new prompt.

Base Prompt: "${mainPrompt}"

Character Description to Integrate: "${description}"

Return ONLY the final, merged prompt string. Do not add any extra commentary.`;

        const response = await aiClient.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: mergePrompt,
        });
        
        setMainPrompt(response.text.trim());

    } catch (err) {
        console.error("Error merging character prompt:", err);
    } finally {
        setIsMerging(false);
    }
  };


  return (
    <Card
      title={t('aiCharacterGeneratorTitle')}
      onHeaderClick={() => setIsCollapsed(!isCollapsed)}
      topRightAccessory={
        <button className="icon-btn" aria-expanded={!isCollapsed}>
          <ChevronUpIcon style={{ transform: isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)' }} />
        </button>
      }
    >
      {!isCollapsed && (
        <>
          <div className="form-group">
            <input
              type="text"
              className="input-field"
              placeholder={t('characterPlaceholder')}
              value={character}
              onChange={(e) => setCharacter(e.target.value)}
            />
          </div>
          <Slider label={t('numVersionsLabel')} value={numVersions} setValue={setNumVersions} />
          <button className="btn btn-primary" onClick={handleGenerateCharacters} disabled={isLoading || !character}>
            <PaperPlaneIcon />
            {isLoading ? t('generatingButton') : t('generateCharacterButton')}
          </button>
          {isLoading && <LoadingSpinner />}
          {error && (
            <div style={{ color: '#f87171', marginTop: '1rem', background: 'rgba(248, 113, 113, 0.1)', border: '1px solid #f87171', borderRadius: '0.5rem', padding: '0.75rem' }}>
              <strong>Error:</strong> {error}
            </div>
          )}
          {!isLoading && versions.length > 0 && (
            <div className="results-list">
              {versions.map((version, index) => (
                <div key={index} className="result-item">
                  <div className="result-item-header">
                    <h4 className="result-item-title">{version.title}</h4>
                    <button className="btn btn-tertiary btn-load" onClick={() => handleLoadCharacter(version.description)} disabled={isMerging}>
                      {isMerging ? t('generatingButton') : t('loadButton')}
                    </button>
                  </div>
                  <p className="result-item-description">{version.description}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
};

export const StyleSelectorPanel = ({ selectedStyleDisplayName, onOpenModal }) => {
  const { t } = useLanguage();

  return (
    <Card title={t('styleSelectorTitle')}>
      <div className="style-selector-display">
        <span className="current-style-name">{selectedStyleDisplayName}</span>
        <button className="btn btn-secondary" onClick={onOpenModal}>
            {t('changeButton')}
        </button>
      </div>
    </Card>
  );
};

export const StyleSelectorModal = ({
  isOpen,
  onClose,
  styles,
  customStyles,
  selectedStyle,
  setSelectedStyle,
  setCustomStyles
}) => {
  const { t } = useLanguage();

  const handleSelectStyle = (style: string) => {
    setSelectedStyle(style);
    onClose();
  };

  const handleAddCustomStyle = () => {
    const newStyle = prompt(t('enterStylePrompt'));
    if (newStyle && newStyle.trim() && !customStyles.includes(newStyle.trim())) {
      const updatedStyles = [...customStyles, newStyle.trim()];
      setCustomStyles(updatedStyles);
      setSelectedStyle(newStyle.trim());
      onClose();
    }
  };

  const handleDeleteCustomStyle = (e: React.MouseEvent, styleToDelete: string) => {
    e.stopPropagation(); // Prevent selection when deleting
    if (window.confirm(t('confirmDelete', { name: styleToDelete }))) {
      const updatedStyles = customStyles.filter(s => s !== styleToDelete);
      setCustomStyles(updatedStyles);
      // If the deleted style was the selected one, reset to default
      if (selectedStyle === styleToDelete) {
        setSelectedStyle(styles[0]);
      }
    }
  };
  
  if (!isOpen) return null;

  return (
    <div className="prompt-generator-modal-backdrop" onClick={onClose}>
      <div className="prompt-generator-modal-content" onClick={e => e.stopPropagation()}>
        <header className="prompt-generator-modal-header">
          <h3>{t('styleSelectorTitle')}</h3>
          <button className="icon-btn" onClick={onClose} aria-label={t('closeButton')}>
            <XIcon />
          </button>
        </header>
        <div className="prompt-generator-modal-body">
          <div className="form-section">
            <h4>Predefined Styles</h4>
            <div className="style-grid-modal">
              {styles.map((styleKey) => (
                <button
                  key={styleKey}
                  className={`style-option-btn ${selectedStyle === styleKey ? 'active' : ''}`}
                  onClick={() => handleSelectStyle(styleKey)}
                >
                  {t(styleKey as TranslationKey)}
                </button>
              ))}
            </div>
          </div>

          <div className="form-section">
            <h4>Custom Styles</h4>
            <div className="style-grid-modal">
              {customStyles.map((style) => (
                <button
                  key={style}
                  className={`style-option-btn custom-style-btn ${selectedStyle === style ? 'active' : ''}`}
                  onClick={() => handleSelectStyle(style)}
                >
                  <span>{style}</span>
                  <button
                    className="icon-btn delete-style-btn"
                    onClick={(e) => handleDeleteCustomStyle(e, style)}
                    title={t('deleteButton')}
                  >
                    <XIcon />
                  </button>
                </button>
              ))}
            </div>
             <button className="btn btn-secondary" onClick={handleAddCustomStyle} style={{ marginTop: '1rem' }}>
              <PlusIcon /> {t('addStyle')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


const Checkbox = ({ label, checked, onChange, disabled }) => (
    <label className={`checkbox-container ${disabled ? 'disabled' : ''}`}>
        <input type="checkbox" className="checkbox-input" checked={checked} onChange={onChange} disabled={disabled} />
        <span className="checkbox-custom">
            <CheckIcon />
        </span>
        {label}
    </label>
);


export const ReferenceImagePanel = ({ 
  referenceImage, setReferenceImage, 
  useRefForBodyShape, setUseRefForBodyShape, 
  useRefForClothing, setUseRefForClothing,
  useRefForFace, setUseRefForFace,
  useRefForComposition, setUseRefForComposition,
  useRefForPose, setUseRefForPose,
  useRefForExpression, setUseRefForExpression,
  useCosplayMode, setUseRefForCosplayMode,
  genderOverride, setGenderOverride
}) => {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(true);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReferenceImage(reader.result as string);
        // Set all reference options to true by default
        setUseRefForFace(true);
        setUseRefForBodyShape(true);
        setUseRefForClothing(true);
        setUseRefForComposition(true);
        setUseRefForPose(true);
        setUseRefForExpression(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setReferenceImage(null);
    if(fileInputRef.current) {
        fileInputRef.current.value = "";
    }
  };

  const accessories = (
    <>
        <button className="icon-btn blue" disabled title={t('premiumFeatureTooltip')}>
          <LockIcon />
        </button>
        <button className="icon-btn" aria-expanded={!isCollapsed}>
            <ChevronUpIcon style={{ transform: isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)' }} />
        </button>
    </>
  );

  return (
    <Card 
      title={t('referenceImageTitle')} 
      topRightAccessory={accessories}
      onHeaderClick={() => setIsCollapsed(!isCollapsed)}
    >
      {!isCollapsed && (
        <>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                style={{ display: 'none' }}
                accept="image/png, image/jpeg, image/webp"
            />
            
            {referenceImage ? (
                <div className="image-preview-container">
                <img src={referenceImage} alt="Reference Preview" className="image-preview" />
                <button className="icon-btn btn-remove-image" onClick={handleRemoveImage} title={t('removeImageButton')}>
                    <XIcon />
                </button>
                </div>
            ) : (
                <button className="btn btn-secondary" onClick={handleUploadClick}>
                <UploadIcon />
                {t('uploadImageButton')}
                </button>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <Checkbox 
                    label={t('useRefForFaceLabel')} 
                    checked={useRefForFace} 
                    onChange={(e) => setUseRefForFace(e.target.checked)}
                    disabled={!referenceImage}
                />
                <Checkbox 
                    label={t('useRefForBodyShapeLabel')} 
                    checked={useRefForBodyShape} 
                    onChange={(e) => setUseRefForBodyShape(e.target.checked)}
                    disabled={!referenceImage}
                />
                 <Checkbox 
                    label={t('useRefForClothingLabel')} 
                    checked={useRefForClothing} 
                    onChange={(e) => setUseRefForClothing(e.target.checked)} 
                    disabled={!referenceImage}
                />
                <Checkbox 
                    label={t('useRefForCompositionLabel')} 
                    checked={useRefForComposition} 
                    onChange={(e) => setUseRefForComposition(e.target.checked)} 
                    disabled={!referenceImage}
                />
                 <Checkbox 
                    label={t('useRefForPoseLabel')} 
                    checked={useRefForPose} 
                    onChange={(e) => setUseRefForPose(e.target.checked)}
                    disabled={!referenceImage}
                />
                <Checkbox 
                    label={t('useRefForExpressionLabel')} 
                    checked={useRefForExpression} 
                    onChange={(e) => setUseRefForExpression(e.target.checked)}
                    disabled={!referenceImage}
                />
                <Checkbox 
                    label={t('enableCosplayModeLabel')} 
                    checked={useCosplayMode} 
                    onChange={(e) => setUseRefForCosplayMode(e.target.checked)} 
                    disabled={!referenceImage}
                />
                </div>
                <div className="form-group">
                    <label className="form-label">{t('genderLabel')}</label>
                    <div className={`gender-selector ${!referenceImage ? 'disabled' : ''}`}>
                        <button 
                            className={`gender-option ${genderOverride === 'same' ? 'active' : ''}`}
                            onClick={() => setGenderOverride('same')}
                        >
                            {t('genderOptionSame')}
                        </button>
                        <button 
                            className={`gender-option ${genderOverride === 'male' ? 'active' : ''}`}
                            onClick={() => setGenderOverride('male')}
                        >
                            {t('genderOptionMale')}
                        </button>
                        <button 
                            className={`gender-option ${genderOverride === 'female' ? 'active' : ''}`}
                            onClick={() => setGenderOverride('female')}
                        >
                            {t('genderOptionFemale')}
                        </button>
                    </div>
                </div>
            </div>
        </>
      )}
    </Card>
  );
};

export const RealisticCosplayPanel = ({ onOpenRealisticCosplay }) => {
  const { t } = useLanguage();
  return (
    <Card title={t('realisticCosplayButton')}>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
        {t('realisticCosplayPanelDescription')}
      </p>
      <button className="btn btn-primary" onClick={onOpenRealisticCosplay} style={{ width: '100%' }}>
        <UsersIcon /> {t('launchButton')}
      </button>
    </Card>
  );
};

interface DreamStory {
  title: string;
  description: string;
  imageUrl?: string;
  videoUrl?: string;
  isGeneratingImage?: boolean;
  isGeneratingVideo?: boolean;
  generationStatus?: string;
  error?: string;
  aspectRatio?: AspectRatio;
}

const DreamMediaViewerModal: React.FC<{
    media: { storyIndex: number; story: DreamStory; type: 'image' | 'video' };
    onClose: () => void;
    onMakeAbsurd: (storyIndex: number, type: 'image' | 'video', absurdityLevel: number) => void;
    onStyleChange: (storyIndex: number, prompt: string) => void;
    onSceneChange: (storyIndex: number, prompt: string) => void;
    onMagicEdit: (storyIndex: number, annotations: any[], enhanceQuality: boolean, canvasSize: {width: number, height: number}, brushSize: number) => void;
    isGenerating: boolean;
}> = ({ media, onClose, onMakeAbsurd, onStyleChange, onSceneChange, onMagicEdit, isGenerating }) => {
    const { t } = useLanguage();
    const [editMode, setEditMode] = useState<'view' | 'style' | 'scene' | 'magicPen'>('view');
    const imageRef = useRef<HTMLImageElement>(null);
    const viewerMainRef = useRef<HTMLDivElement>(null);
    const maskCanvasRef = useRef<HTMLCanvasElement>(null);
    const panStart = useRef({ x: 0, y: 0 });

    const [scale, setScale] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const [isAbsurdityControlOpen, setIsAbsurdityControlOpen] = useState(false);
    const [absurdityLevel, setAbsurdityLevel] = useState(5);
    const [annotations, setAnnotations] = useState([]);
    const [isDrawing, setIsDrawing] = useState(false);
    const [brushSize, setBrushSize] = useState(40);
    const activeAnnotationIdRef = useRef<number | null>(null);

    const resetZoom = useCallback(() => {
        setScale(1);
        setPosition({ x: 0, y: 0 });
    }, []);

    useEffect(() => {
        resetZoom();
        if (editMode !== 'magicPen') {
            setAnnotations([]);
        }
    }, [editMode, media.story.imageUrl, resetZoom]);
    
    const handleWheel = (e: React.WheelEvent) => {
        if (!viewerMainRef.current) return;
        e.preventDefault();
        const rect = viewerMainRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const newScale = Math.max(0.5, Math.min(5, scale - e.deltaY * 0.005));
        const newX = x - (x - position.x) * (newScale / scale);
        const newY = y - (y - position.y) * (newScale / scale);
        setScale(newScale);
        setPosition({ x: newX, y: newY });
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if (e.button !== 0 || editMode === 'magicPen') return;
        e.preventDefault();
        setIsPanning(true);
        panStart.current = { x: e.clientX - position.x, y: e.clientY - position.y };
    };
    const handleMouseUp = () => setIsPanning(false);
    const handleMouseLeave = () => setIsPanning(false);
    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isPanning) return;
        e.preventDefault();
        setPosition({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
    };
    
    const redrawAllMasks = useCallback(() => {
        if (!maskCanvasRef.current) return;
        const canvas = maskCanvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        annotations.forEach(anno => {
            if (!anno.path) return;
            ctx.beginPath();
            ctx.lineWidth = brushSize;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = anno.color.hex;
            ctx.globalAlpha = 0.6;
            ctx.stroke(anno.path);
        });
        ctx.globalAlpha = 1.0;
    }, [annotations, brushSize]);

    useLayoutEffect(() => {
        if (editMode === 'magicPen' && imageRef.current && maskCanvasRef.current) {
            const image = imageRef.current;
            const canvas = maskCanvasRef.current;
            const resizeObserver = new ResizeObserver(() => {
                const rect = image.getBoundingClientRect();
                const containerRect = image.parentElement.getBoundingClientRect();
                canvas.style.position = 'absolute';
                canvas.style.left = `${rect.left - containerRect.left}px`;
                canvas.style.top = `${rect.top - containerRect.top}px`;
                canvas.width = rect.width;
                canvas.height = rect.height;
                redrawAllMasks();
            });
            resizeObserver.observe(image);
            return () => resizeObserver.disconnect();
        }
    }, [editMode, media.story.imageUrl, redrawAllMasks]);
    
    const getCoords = (e) => {
        const canvas = maskCanvasRef.current;
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const handleMaskMouseDown = (e) => {
        const coords = getCoords(e);
        if (!coords) return;
        setIsDrawing(true);
        const newId = Date.now();
        activeAnnotationIdRef.current = newId;
        const newPath = new Path2D();
        newPath.moveTo(coords.x, coords.y);
        setAnnotations(prev => [...prev, { id: newId, name: `Area ${prev.length + 1}`, prompt: '', color: MASK_COLORS[prev.length % MASK_COLORS.length], path: newPath }]);
    };

    const handleMaskMouseMove = (e) => {
        if (!isDrawing) return;
        const coords = getCoords(e);
        if (!coords) return;
        setAnnotations(prev => prev.map(a => {
            if (a.id === activeAnnotationIdRef.current) a.path.lineTo(coords.x, coords.y);
            return a;
        }));
        redrawAllMasks();
    };

    const handleMaskMouseUp = () => setIsDrawing(false);

    const handleDownload = () => {
        const url = media.type === 'image' ? media.story.imageUrl : media.story.videoUrl;
        if (!url) return;
        const link = document.createElement('a');
        link.href = url;
        link.download = `dream_story_${media.storyIndex}.${media.type === 'image' ? 'png' : 'mp4'}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const hasActiveAnnotations = annotations.some(a => a.prompt.trim());

    return (
        <div className="dream-media-viewer-backdrop" onClick={onClose}>
            <div className="dream-media-viewer-content" onClick={(e) => e.stopPropagation()}>
                <header className="prompt-generator-modal-header" style={{position: 'absolute', top: 0, left:0, right: 0, zIndex: 1210, borderBottom: 'none', background: 'linear-gradient(to bottom, rgba(0,0,0,0.5), transparent)'}}>
                    <h3 style={{color: 'white', textShadow: '0 1px 3px rgba(0,0,0,0.8)'}}>{media.story.title}</h3>
                    <button className="icon-btn" onClick={onClose} style={{color: 'white', background: 'rgba(0,0,0,0.5)', borderRadius: '50%'}}><XIcon /></button>
                </header>
                {/* FIX: Corrected event handler from non-existent 'handleUp' to 'handleMouseLeave'. */}
                <main className="dream-media-viewer-main" ref={viewerMainRef} onWheel={handleWheel} onMouseDown={handleMouseDown} onMouseUp={handleMouseUp} onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>
                    <div className={`dream-media-viewer-image-wrapper ${isPanning ? 'panning' : ''}`}>
                         {media.type === 'image' ? (
                            <>
                                <img ref={imageRef} src={media.story.imageUrl} alt="Generated story" className="dream-media-viewer-media" style={{ transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`, transition: isPanning ? 'none' : 'transform 0.1s ease-out' }} />
                                {editMode === 'magicPen' && <canvas ref={maskCanvasRef} className="editor-mask-canvas" onMouseDown={handleMaskMouseDown} onMouseMove={handleMaskMouseMove} onMouseUp={handleMaskMouseUp} onMouseLeave={handleMaskMouseUp} />}
                            </>
                        ) : (
                            <video src={media.story.videoUrl} controls autoPlay className="dream-media-viewer-media" />
                        )}
                        {isGenerating && <div className="editor-loading-overlay"><LoadingSpinner/></div>}
                    </div>
                </main>
                
                {editMode === 'magicPen' && media.type === 'image' && (
                     <div className="dream-viewer-magic-panel">
                        <div className="magic-edit-controls">
                             <Slider label={t('magicEditBrushSize')} value={brushSize} setValue={setBrushSize} min={5} max={100} />
                        </div>
                        <div className="magic-edit-annotations" style={{flexGrow: 1}}>
                            {annotations.map(anno => (
                                <div key={anno.id} className="annotation-item">
                                    <div className="annotation-header">
                                        <div className="annotation-color-swatch" style={{ backgroundColor: anno.color.hex }}></div>
                                        <input type="text" className="input-field" value={anno.name} onChange={e => setAnnotations(p => p.map(a => a.id === anno.id ? {...a, name: e.target.value} : a))} />
                                        <button className="icon-btn" title={t('deleteButton')} onClick={() => setAnnotations(p => p.filter(a => a.id !== anno.id))}><TrashIcon /></button>
                                    </div>
                                    <textarea className="textarea-field" placeholder={t('magicEditAnnotationPromptPlaceholder')} value={anno.prompt} onChange={e => setAnnotations(p => p.map(a => a.id === anno.id ? {...a, prompt: e.target.value} : a))} />
                                </div>
                            ))}
                        </div>
                     </div>
                )}


                <div className="dream-media-viewer-actions">
                    <div className="dream-media-viewer-action-group">
                        {media.type === 'image' && (
                           <>
                            <div className="dream-media-viewer-zoom-controls">
                               <button className="icon-btn" onClick={() => setScale(s => Math.max(0.5, s - 0.2))}><MinusIcon/></button>
                               <span className="zoom-level-display">{Math.round(scale*100)}%</span>
                               <button className="icon-btn" onClick={() => setScale(s => Math.min(5, s + 0.2))}><PlusIcon/></button>
                               <button className="btn btn-secondary" style={{padding: '0.6rem'}} onClick={resetZoom}>{t('resetButton')}</button>
                            </div>
                            <div style={{width: '1px', height: '24px', backgroundColor: 'var(--border-color)'}}></div>
                            <button className="icon-btn" title="Control Absurdity" onClick={() => setIsAbsurdityControlOpen(true)} disabled={isGenerating || editMode !== 'view'}><SparklesIcon /></button>
                            <button className="icon-btn" title="Change Style" onClick={() => setEditMode('style')} disabled={isGenerating || editMode !== 'view'}><Wand2Icon /></button>
                            <button className="icon-btn" title="Magic Pen" onClick={() => setEditMode('magicPen')} disabled={isGenerating || editMode !== 'view'}><MagicWandIcon /></button>
                            <button className="icon-btn" title="Edit Scene" onClick={() => setEditMode('scene')} disabled={isGenerating || editMode !== 'view'}><MountainIcon /></button>
                           </>
                        )}
                        {media.type === 'video' && <button className="btn btn-secondary" onClick={() => setIsAbsurdityControlOpen(true)} disabled={isGenerating}><SparklesIcon /> Control Absurdity</button>}
                    </div>

                    {editMode === 'magicPen' ? (
                         <div className="dream-media-viewer-action-group">
                            <button className="btn btn-secondary" onClick={() => setEditMode('view')}>{t('backButton')}</button>
                            <button className="btn btn-primary" onClick={() => maskCanvasRef.current && onMagicEdit(media.storyIndex, annotations, false, { width: maskCanvasRef.current.width, height: maskCanvasRef.current.height }, brushSize)} disabled={isGenerating || !hasActiveAnnotations}>{t('applyButton')}</button>
                        </div>
                    ) : (
                         <div className="dream-media-viewer-action-group">
                            <button className="btn btn-primary" onClick={handleDownload}><DownloadIcon /> {t('downloadButton')}</button>
                        </div>
                    )}
                </div>

                {isAbsurdityControlOpen && (
                    <div className="dream-media-viewer-sub-modal-backdrop">
                        <div className="dream-media-viewer-sub-modal-content" onClick={e => e.stopPropagation()}>
                            <div className="form-group">
                                <Slider label="Absurdity Level" value={absurdityLevel} setValue={setAbsurdityLevel} min={1} max={10} step={1} />
                            </div>
                            <div style={{display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem'}}>
                                <button type="button" className="btn btn-secondary" onClick={() => setIsAbsurdityControlOpen(false)}>{t('closeButton')}</button>
                                <button type="button" className="btn btn-primary" onClick={() => {
                                    onMakeAbsurd(media.storyIndex, media.type, absurdityLevel);
                                    setIsAbsurdityControlOpen(false);
                                }} disabled={isGenerating}>{t('applyButton')}</button>
                            </div>
                        </div>
                    </div>
                )}

                {(editMode === 'style' || editMode === 'scene') && (
                    <div className="dream-media-viewer-sub-modal-backdrop">
                        <div className="dream-media-viewer-sub-modal-content" onClick={e => e.stopPropagation()}>
                            <form onSubmit={(e) => {
                                e.preventDefault();
                                const prompt = e.currentTarget.prompt.value;
                                if (editMode === 'style') onStyleChange(media.storyIndex, prompt);
                                if (editMode === 'scene') onSceneChange(media.storyIndex, prompt);
                            }}>
                                <div className="form-group">
                                    <label className="form-label">{editMode === 'style' ? 'Enter New Style' : 'Describe New Scene'}</label>
                                    <textarea name="prompt" className="textarea-field" rows={3} autoFocus />
                                </div>
                                <div style={{display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem'}}>
                                    <button type="button" className="btn btn-secondary" onClick={() => setEditMode('view')}>{t('closeButton')}</button>
                                    <button type="submit" className="btn btn-primary" disabled={isGenerating}>{t('applyButton')}</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export const DreamTypewriterModal = ({
  onClose,
  getAiClient,
  mainPrompt,
  setMainPrompt,
}) => {
  const { t, language } = useLanguage();
  const [promptInput, setPromptInput] = useState('');
  const [themeStyle, setThemeStyle] = useState('');
  const [themeStyleKey, setThemeStyleKey] = useState<TranslationKey | null>(null);
  const [weirdnessLevel, setWeirdnessLevel] = useState(5);
  const [isLoading, setIsLoading] = useState(false);
  const [stories, setStories] = useState<DreamStory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [storyLength, setStoryLength] = useState('Medium');
  const [isMerging, setIsMerging] = useState(false);
  const [viewingMedia, setViewingMedia] = useState<{ storyIndex: number; type: 'image' | 'video' } | null>(null);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceImageAspectRatio, setReferenceImageAspectRatio] = useState<number | null>(null);
  const dreamFileInputRef = useRef<HTMLInputElement>(null);
  
  const lengthOptions: {value: string, labelKey: TranslationKey}[] = [
    { value: 'Short', labelKey: 'lengthShortWeird' },
    { value: 'Medium', labelKey: 'lengthMediumWeird' },
    { value: 'Long', labelKey: 'lengthLongWeird' },
    { value: 'Absurd', labelKey: 'lengthAbsurdWeird' },
  ];

  const themeOptions: {value: string, labelKey: TranslationKey}[] = [
      { value: 'Default Theme', labelKey: 'themeDefault'},
      { value: 'Realistic', labelKey: 'themeRealistic'},
      { value: 'Photography', labelKey: 'themePhotography'},
      { value: 'Funny', labelKey: 'themeFunny'},
      { value: 'Absurd', labelKey: 'themeAbsurd'},
      { value: 'Fairy Tale', labelKey: 'themeFairy'},
      { value: 'Wasteland', labelKey: 'themeWasteland'},
      { value: 'Cyberpunk', labelKey: 'themeCyber'},
      { value: 'Game', labelKey: 'themeGame'},
  ];

  useEffect(() => {
    if (themeStyleKey) {
        setThemeStyle(t(themeStyleKey));
    }
  }, [language, themeStyleKey, t]);
  
  const handleDreamUploadClick = () => dreamFileInputRef.current?.click();
  
  const handleDreamFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onloadend = () => {
            const dataUrl = reader.result as string;
            setReferenceImage(dataUrl);
            const img = new Image();
            img.onload = () => {
                setReferenceImageAspectRatio(img.naturalWidth / img.naturalHeight);
            };
            img.src = dataUrl;
        };
        reader.readAsDataURL(file);
    }
  };
  
  const updateStoryState = (index: number, updates: Partial<DreamStory>) => {
    setStories(prev => prev.map((s, i) => i === index ? { ...s, ...updates } : s));
  };

  const handleGenerateStories = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setStories([]);
    setError(null);

    try {
      const aiClient = await getAiClient();
      if (!aiClient) {
        throw new Error("AI Client not available. Check API Key.");
      }
      const { Type } = await import('@google/genai');
      
      const prompt = `Generate 3 weird, surreal, and creative story snippets based on the following inputs.
- Core Prompt: "${promptInput || 'anything'}"
- Theme/Style: "${themeStyle || 'anything goes'}"
- Weirdness Level: ${weirdnessLevel}/10 (1 is slightly strange, 10 is completely absurd and nonsensical).
- Length: ${storyLength}.
For each story, provide a short, catchy title and a compelling narrative paragraph.`;

      const response = await aiClient.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              stories: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ['title', 'description']
                }
              }
            },
            required: ['stories']
          },
        },
      });

      const result = JSON.parse(response.text);
      const storiesWithDefaults = (result.stories || []).map((story: Omit<DreamStory, 'aspectRatio'>): DreamStory => ({
          ...story,
          aspectRatio: '16:9' as AspectRatio,
      }));
      setStories(storiesWithDefaults);
    } catch (error) {
      console.error("Error generating story:", error);
      setError((error as Error).message || 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyStory = async (description: string) => {
    if (isMerging) return;

    if (!mainPrompt.trim()) {
      setMainPrompt(description);
      onClose();
      return;
    }

    setIsMerging(true);
    try {
      const aiClient = await getAiClient();
      if (!aiClient) throw new Error("AI Client not available.");
      
      const mergePrompt = `You are a prompt engineering assistant. Your task is to creatively combine a base prompt with a new story concept. Rewrite the base prompt to naturally incorporate the new story, creating a single, cohesive, and detailed new prompt.

Base Prompt: "${mainPrompt}"

New Story to Integrate: "${description}"

Return ONLY the final, merged prompt. Do not add any extra commentary.`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: mergePrompt,
      });
      
      setMainPrompt(response.text.trim());

    } catch (err) {
      console.error("Error merging story prompt:", err);
    } finally {
      setIsMerging(false);
      onClose();
    }
  };

  const handleGenerateImageForStory = async (storyIndex: number) => {
    const story = stories[storyIndex];
    if (!story || story.isGeneratingImage || story.isGeneratingVideo) return;
    updateStoryState(storyIndex, { isGeneratingImage: true, generationStatus: 'Generating image...', error: undefined });
    try {
        const aiClient = await getAiClient();
        if (!aiClient) throw new Error("AI Client not available.");
        
        if (referenceImage) {
            const { mimeType, data } = dataUrlToBlob(referenceImage);
            if (!mimeType || !data) throw new Error("Invalid reference image.");
            
            const prompt = `**AI TASK: Creative Scene Transformation**
**Input:** A reference image.
**Objective:** Transform the reference image into a new scene based on the following story description. The output should be a high-quality, photorealistic image that visually represents the story while using the reference image as a strong compositional and subject-matter guide.
**Story Description:** "${story.description}"
**Style:** ${themeStyle || 'surreal'}
**Weirdness:** ${weirdnessLevel}/10
**Output Aspect Ratio:** The final image must have a ${story.aspectRatio} aspect ratio.`;
            
            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: [{ inlineData: { mimeType, data } }, { text: prompt }] },
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT] }
            });

            const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
            if (!imagePart?.inlineData) throw new Error(response.text || "Failed to generate image from reference.");
            const imageUrl = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
            updateStoryState(storyIndex, { imageUrl, isGeneratingImage: false, generationStatus: '' });
        } else {
            const prompt = `Style: ${themeStyle || 'surreal'}. Weirdness: ${weirdnessLevel}/10. A vivid, high-resolution, photorealistic image depicting the following story: "${story.description}"`;
            const response = await aiClient.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt,
                config: { numberOfImages: 1, aspectRatio: story.aspectRatio || '16:9', outputMimeType: 'image/png' }
            });
            const imageUrl = `data:image/png;base64,${response.generatedImages[0].image.imageBytes}`;
            updateStoryState(storyIndex, { imageUrl, isGeneratingImage: false, generationStatus: '' });
        }
    } catch (e) {
        console.error(e);
        updateStoryState(storyIndex, { isGeneratingImage: false, generationStatus: 'Error', error: (e as Error).message });
    }
  };
  
  const handleGenerateVideoForStory = async (storyIndex: number) => {
    const story = stories[storyIndex];
    if (!story || story.isGeneratingImage || story.isGeneratingVideo) return;
    updateStoryState(storyIndex, { isGeneratingVideo: true, generationStatus: 'Preparing video...', error: undefined });
    try {
        const aiClient = await getAiClient();
        if (!aiClient) throw new Error("AI Client not available.");

        const prompt = `Style: ${themeStyle || 'surreal'}. Weirdness: ${weirdnessLevel}/10. A cinematic, 4-second video bringing this story to life: "${story.description}"`;
        const { mimeType, data: imageBytes } = referenceImage ? dataUrlToBlob(referenceImage) : { mimeType: null, data: null };

        let operation = await aiClient.models.generateVideos({
            model: 'veo-3.1-fast-generate-preview',
            prompt,
            ...(referenceImage && imageBytes && mimeType && { image: { imageBytes, mimeType } }),
            config: { numberOfVideos: 1 }
        });
        
        while (!operation.done) {
            updateStoryState(storyIndex, { generationStatus: 'Processing video...' });
            await new Promise(resolve => setTimeout(resolve, 10000));
            operation = await aiClient.operations.getVideosOperation({ operation });
        }

        const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (!downloadLink) throw new Error('Video generation failed to return a link.');

        const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
        const videoBlob = await response.blob();
        const videoUrl = URL.createObjectURL(videoBlob);
        updateStoryState(storyIndex, { videoUrl, isGeneratingVideo: false, generationStatus: '' });

    } catch (e) {
        console.error(e);
        updateStoryState(storyIndex, { isGeneratingVideo: false, generationStatus: 'Error', error: (e as Error).message });
    }
  };

  const performImageEdit = async (storyIndex: number, prompt: string) => {
    const story = stories[storyIndex];
    if (!story.imageUrl) return;
    setViewingMedia(null);
    updateStoryState(storyIndex, { isGeneratingImage: true, generationStatus: 'Editing image...', error: undefined });
    try {
        const aiClient = await getAiClient();
        if (!aiClient) throw new Error("AI Client not available.");
        const { mimeType, data } = dataUrlToBlob(story.imageUrl);
        const response = await aiClient.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ inlineData: { mimeType, data } }, { text: prompt }] },
            config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
        });
        const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (!imagePart?.inlineData) throw new Error(response.text || "Failed to generate edited image.");
        const newImageUrl = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
        updateStoryState(storyIndex, { imageUrl: newImageUrl, isGeneratingImage: false, generationStatus: '' });
    } catch (e) {
        console.error(e);
        updateStoryState(storyIndex, { isGeneratingImage: false, generationStatus: 'Error', error: (e as Error).message });
    }
  };

  const handleMakeAbsurd = async (storyIndex: number, type: 'image' | 'video', absurdityLevel: number) => {
    const story = stories[storyIndex];
    if (type === 'image') {
        const prompt = `This image is based on a story: "${story.description}". The original weirdness was ${weirdnessLevel}/10. Now, take this image and make it even more absurd, surreal, and bizarre. Increase the weirdness to a level of ${absurdityLevel}/10.`;
        performImageEdit(storyIndex, prompt);
    } // Video absurdity is more complex and deferred for now
  };
  
  const handleStyleChange = (storyIndex: number, stylePrompt: string) => {
    const prompt = `Change the artistic style of this image to: "${stylePrompt}". Do not change the subject matter or composition.`;
    performImageEdit(storyIndex, prompt);
  };
  
  const handleSceneChange = (storyIndex: number, scenePrompt: string) => {
    const prompt = `Keep the main subject of the image the same, but change the entire background and scene to: "${scenePrompt}".`;
    performImageEdit(storyIndex, prompt);
  };
  
  const handleMagicEdit = async (storyIndex: number, annotations: any[], enhanceQuality: boolean, canvasSize: {width: number, height: number}, brushSize: number) => {
    const story = stories[storyIndex];
    const activeAnnotations = annotations.filter(a => a.prompt.trim());
    if (!story.imageUrl || activeAnnotations.length === 0) return;
    
    setViewingMedia(null);
    updateStoryState(storyIndex, { isGeneratingImage: true, generationStatus: 'Applying magic edit...', error: undefined });
    
    try {
        const aiClient = await getAiClient();
        if (!aiClient) throw new Error("AI Client not ready");

        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        const img = new Image();
        img.src = story.imageUrl;
        await new Promise(resolve => { img.onload = resolve; });

        tempCanvas.width = img.naturalWidth;
        tempCanvas.height = img.naturalHeight;
        tempCtx.drawImage(img, 0, 0);

        const scaleX = img.naturalWidth / canvasSize.width;
        const scaleY = img.naturalHeight / canvasSize.height;

        activeAnnotations.forEach(anno => {
            tempCtx.save();
            tempCtx.scale(scaleX, scaleY);
            tempCtx.lineWidth = brushSize;
            tempCtx.lineCap = 'round';
            tempCtx.lineJoin = 'round';
            tempCtx.strokeStyle = anno.color.hex;
            tempCtx.globalAlpha = 0.7;
            tempCtx.stroke(anno.path);
            tempCtx.restore();
        });

        const maskedImageDataUrl = tempCanvas.toDataURL('image/jpeg');
        const { mimeType, data } = dataUrlToBlob(maskedImageDataUrl);
        const imagePart = { inlineData: { mimeType, data } };

        const instructions = activeAnnotations.map(a => `- In the area marked with **${a.color.name}**, change it to: "${a.prompt}"`).join('\n');
        const prompt = `**AI TASK: PRECISION IMAGE INPAINTING**\nBased on the colored masks in the image, apply the following changes:\n${instructions}\n\nKeep all un-masked areas of the image identical to the original.`;

        const response = await aiClient.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [imagePart, { text: prompt }] },
            config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
        });

        const imagePartResponse = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (!imagePartResponse?.inlineData) throw new Error(response.text || "Failed to generate magic edit.");
        const newImageUrl = `data:${imagePartResponse.inlineData.mimeType};base64,${imagePartResponse.inlineData.data}`;
        updateStoryState(storyIndex, { imageUrl: newImageUrl, isGeneratingImage: false, generationStatus: '' });

    } catch (e) {
        console.error("Error with Magic Edit:", e);
        updateStoryState(storyIndex, { isGeneratingImage: false, generationStatus: 'Error', error: (e as Error).message });
    }
  };


  const anyGenerationInProgress = stories.some(s => s.isGeneratingImage || s.isGeneratingVideo);
  
  const getClosestAspectRatio = (ratio: number): AspectRatio => {
      const ratios: { name: AspectRatio; value: number }[] = [
          { name: '1:1', value: 1 },
          { name: '16:9', value: 16 / 9 },
          { name: '9:16', value: 9 / 16 },
          { name: '4:3', value: 4 / 3 },
          { name: '3:4', value: 3 / 4 },
      ];
      return ratios.reduce((prev, curr) => 
          Math.abs(curr.value - ratio) < Math.abs(prev.value - ratio) ? curr : prev
      ).name;
  };

  return (
    <div className="prompt-generator-modal-backdrop">
      <div className="dream-typewriter-modal-content">
        <header className="prompt-generator-modal-header">
            <h3>{t('dreamTypewriterTitle')}</h3>
            <button className="icon-btn" onClick={onClose} aria-label="Close">
                <XIcon />
            </button>
        </header>
        <div className="dream-typewriter-body">
            <div className="dream-typewriter-controls">
                <div className="form-group">
                    <label className="form-label">{t('dreamPromptInputLabel')}</label>
                    <textarea 
                        className="textarea-field" 
                        rows={4} 
                        placeholder={t('dreamPromptInputPlaceholder')}
                        value={promptInput}
                        onChange={(e) => setPromptInput(e.target.value)}
                    />
                </div>

                 <div className="form-group">
                    <label className="form-label">Reference Image (Optional)</label>
                     <input
                        type="file"
                        ref={dreamFileInputRef}
                        onChange={handleDreamFileChange}
                        style={{ display: 'none' }}
                        accept="image/png, image/jpeg, image/webp"
                    />
                    <div style={{display: 'flex', gap: '0.5rem'}}>
                        <button
                            className={`btn btn-secondary ${referenceImage ? 'active' : ''}`}
                            onClick={handleDreamUploadClick}
                            style={{width: '100%'}}
                        >
                            <UploadIcon />
                            {referenceImage ? 'Reference Image Uploaded' : 'Upload Reference Image'}
                        </button>
                        {referenceImage && (
                            <button
                                className="btn btn-secondary"
                                onClick={() => {
                                  setReferenceImage(null);
                                  setReferenceImageAspectRatio(null);
                                  if (dreamFileInputRef.current) dreamFileInputRef.current.value = "";
                                }}
                            >
                                <XIcon />
                            </button>
                        )}
                    </div>
                </div>

                <div className="form-group">
                    <label className="form-label">{t('themeStyleLabel')}</label>
                    <input
                        type="text"
                        className="input-field"
                        placeholder={t('themeStylePlaceholder')}
                        value={themeStyle}
                        onChange={(e) => {
                            setThemeStyle(e.target.value);
                            setThemeStyleKey(null);
                        }}
                    />
                    <div className="prompt-templates-grid" style={{marginTop: '0.75rem'}}>
                        {themeOptions.map(opt => (
                            <button
                                key={opt.value}
                                className={`btn btn-secondary ${themeStyleKey === opt.labelKey ? 'active' : ''}`}
                                style={{fontSize: '0.875rem', padding: '0.5rem', justifyContent: 'center'}}
                                onClick={() => setThemeStyleKey(opt.labelKey)}
                            >
                                {t(opt.labelKey)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="form-group">
                    <Slider label={t('weirdnessLevelLabel')} value={weirdnessLevel} setValue={setWeirdnessLevel} />
                    <div className="dream-typewriter-slider-labels">
                        <span>{t('weirdnessSliderNormal')}</span>
                        <span>{t('weirdnessSliderWeird')}</span>
                        <span>{t('weirdnessSliderAbsurd')}</span>
                    </div>
                </div>

                <div className="form-group">
                    <label className="form-label">{t('length')}</label>
                    <div className="modal-length-selector">
                        {lengthOptions.map(opt => (
                            <button 
                                key={opt.value}
                                className={`length-option ${storyLength === opt.value ? 'active' : ''}`}
                                onClick={() => setStoryLength(opt.value)}
                            >
                                {t(opt.labelKey)}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
            <div className="dream-typewriter-results">
                {isLoading ? (
                    <LoadingSpinner />
                ) : error ? (
                    <div style={{ color: '#f87171', background: 'rgba(248, 113, 113, 0.1)', border: '1px solid #f87171', borderRadius: '0.5rem', padding: '1rem' }}>
                        <strong>Error:</strong> {error}
                    </div>
                ) : stories.length > 0 ? (
                    <div className="dream-story-grid">
                        <h4 style={{marginBottom: '-0.5rem'}}>{t('generatedStoriesTitle')}</h4>
                        {stories.map((story, index) => (
                            <div key={index} className="dream-story-card">
                                <div className="dream-story-header">
                                    <h4>{story.title || t('storyCardTitle', { index: index + 1 })}</h4>
                                    <button className="btn btn-tertiary" onClick={() => handleApplyStory(story.description)} disabled={isMerging}>
                                        {isMerging ? t('generatingButton') : t('applyButton')}
                                    </button>
                                </div>
                                <p className="result-item-description">{story.description}</p>
                                <div className="dream-story-media">
                                    {story.isGeneratingImage || story.isGeneratingVideo ? (
                                        <>
                                            <LoadingSpinner />
                                            <p style={{marginTop: '0.5rem'}}>{story.generationStatus}</p>
                                        </>
                                    ) : story.imageUrl ? (
                                        <img src={story.imageUrl} alt={`Visual for ${story.title}`} onClick={() => setViewingMedia({storyIndex: index, type: 'image'})} />
                                    ) : story.videoUrl ? (
                                        <video src={story.videoUrl} loop muted playsInline onClick={() => setViewingMedia({storyIndex: index, type: 'video'})} />
                                    ) : null}
                                </div>
                                 <div className="dream-story-actions">
                                    <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                                      <AspectRatioButtons
                                          className="compact"
                                          value={story.aspectRatio || '16:9'}
                                          onChange={(newRatio) => updateStoryState(index, { aspectRatio: newRatio })}
                                          disabled={anyGenerationInProgress}
                                      />
                                      <button 
                                          className="icon-btn match-ar" 
                                          title="Match reference aspect ratio" 
                                          disabled={!referenceImageAspectRatio || anyGenerationInProgress}
                                          onClick={() => {
                                              if (referenceImageAspectRatio) {
                                                  updateStoryState(index, { aspectRatio: getClosestAspectRatio(referenceImageAspectRatio) });
                                              }
                                          }}
                                      >
                                          <ImageIcon />
                                      </button>
                                    </div>
                                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                                        <button className="btn btn-secondary" onClick={() => handleGenerateImageForStory(index)} disabled={anyGenerationInProgress}>
                                            <PaperPlaneIcon /> Generate Image
                                        </button>
                                        <button className="btn btn-secondary" onClick={() => handleGenerateVideoForStory(index)} disabled={anyGenerationInProgress}>
                                            <VideoIcon /> Generate Video
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', margin: 'auto' }}>
                        <p>{t('generateWeirdStoryButton')} {t('dynamicPresetsPlaceholder')}</p>
                    </div>
                )}
            </div>
        </div>
        <footer className="prompt-generator-modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
          <button className="btn btn-primary" onClick={handleGenerateStories} disabled={isLoading || anyGenerationInProgress}>
            <SparklesIcon />
            {isLoading ? t('generatingButton') : t('generateWeirdStoryButton')}
          </button>
        </footer>
        {viewingMedia && (
            <DreamMediaViewerModal
                media={{...viewingMedia, story: stories[viewingMedia.storyIndex]}}
                onClose={() => setViewingMedia(null)}
                onMakeAbsurd={handleMakeAbsurd}
                onStyleChange={handleStyleChange}
                onSceneChange={handleSceneChange}
                onMagicEdit={handleMagicEdit}
                isGenerating={anyGenerationInProgress}
            />
        )}
      </div>
    </div>
  );
};

export const MainPromptPanel = ({ mainPrompt, setMainPrompt, onGenerateImage, isGenerating, onGeneratePresets, isGeneratingPresets, referenceImage, onOpenPromptGenerator, onOpenEditorDirectly, onOpenFrameDistillation, onOpenVideoMaster, onOpenDreamTypewriter, onOpenReferenceMaster, onOpenPromptGeneratorWithImage, onOpenJsonGenerator, isImageReadyForInspiration }) => {
  const { t } = useLanguage();

  return (
    <Card 
      className="main-prompt-panel"
      title={t('mainPromptTitle')}
      titleAccessory={
        <button className="icon-btn" onClick={onOpenPromptGenerator} title={t('openPromptGenerator')}>
          <SparklesIcon />
        </button>
      }
      topRightAccessory={
        <>
          <button className="btn btn-secondary" onClick={onGeneratePresets} disabled={isGeneratingPresets || !mainPrompt}>
            <SparklesIcon /> {isGeneratingPresets ? t('generatingButton') : t('generatePresetsButton')}
          </button>
          <button className="btn btn-secondary" onClick={onOpenEditorDirectly}>
            <Wand2Icon /> {t('imageEditorButton')}
          </button>
          <button className="btn btn-secondary" onClick={onOpenFrameDistillation}>
            <FilmIcon /> {t('frameDistillationButton')}
          </button>
          <button className="btn btn-secondary" onClick={onOpenVideoMaster}>
            <VideoIcon /> {t('videoMasterButton')}
          </button>
          <button className="btn btn-secondary" onClick={onOpenDreamTypewriter}>
            <DreamTypewriterIcon /> {t('dreamTypewriterTitle')}
          </button>
          <button className="btn btn-secondary" onClick={onOpenReferenceMaster}>
            <ImageIcon /> {t('referenceMasterButton')}
          </button>
          <button className="btn btn-secondary" onClick={onOpenPromptGeneratorWithImage} disabled={!isImageReadyForInspiration} title={t('promptFromImageButton')}>
             {t('promptFromImageButton')}
          </button>
          <button className="btn btn-secondary" onClick={onOpenJsonGenerator} title={t('jsonGeneratorTitle')}>
            <JsonIcon /> {t('jsonGeneratorButton')}
          </button>
          <button className="btn btn-primary" onClick={onGenerateImage} disabled={isGenerating || (!mainPrompt && !referenceImage)}>
            <PaperPlaneIcon /> {isGenerating ? t('generatingImage') : t('generateImageButton')}
          </button>
        </>
      }
    >
      <textarea
        className="textarea-field"
        placeholder={t('mainPromptPlaceholder')}
        value={mainPrompt}
        onChange={(e) => setMainPrompt(e.target.value)}
        style={{ flexGrow: 1 }}
      />
    </Card>
  );
};

const SmallLoadingSpinner = () => (
  <div className="small-spinner">
    <style>{`
      .small-spinner {
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-radius: 50%;
        border-top: 2px solid #fff;
        width: 16px;
        height: 16px;
        animation: spin 1s linear infinite;
      }
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `}</style>
  </div>
);

export const DynamicPresetsPanel: React.FC<{
  presets: GeneratedPreset[] | null;
  isLoading: boolean;
  mainPrompt: string;
  setMainPrompt: React.Dispatch<React.SetStateAction<string>>;
  getAiClient: () => Promise<any>;
  error: string | null;
  onClear: () => void;
}> = ({ presets, isLoading, mainPrompt, setMainPrompt, getAiClient, error, onClear }) => {
  const { t } = useLanguage();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isIntegrating, setIsIntegrating] = useState(false);

  React.useEffect(() => {
    if (isLoading || (presets && presets.length > 0)) {
      setIsCollapsed(false);
    }
  }, [isLoading, presets]);

  const handlePresetSelect = async (value: string, category: string) => {
    if (!value || isIntegrating || !mainPrompt) {
      return;
    }
    
    setIsIntegrating(true);
    
    try {
        const aiClient = await getAiClient();
        if (!aiClient) {
            throw new Error("AI Client not available.");
        }
        
        const integrationPrompt = `You are a prompt engineering assistant. Your task is to seamlessly integrate a specific detail into a base prompt. Rewrite the base prompt to naturally include the detail, enhancing the overall description. Do not add any extra commentary, just return the single, complete, rewritten prompt string.

Base Prompt: "${mainPrompt}"
Detail to Integrate (${category}): "${value}"`;

        const response = await aiClient.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: integrationPrompt,
        });
        
        setMainPrompt(response.text.trim());

    } catch (err) {
        console.error("Error integrating preset:", err);
    } finally {
        setIsIntegrating(false);
    }
  };
  
  const handleSelectChange = async (e: React.ChangeEvent<HTMLSelectElement>, category: string) => {
    const selectedValue = e.target.value;
    if (!selectedValue) return;
    
    await handlePresetSelect(selectedValue, category);
    
    // Reset the select to the placeholder after integration
    e.target.value = ""; 
  };

  return (
    <Card
      title={t('dynamicPresetsTitle')}
      onHeaderClick={() => setIsCollapsed(!isCollapsed)}
      titleAccessory={isIntegrating ? <SmallLoadingSpinner /> : null}
      topRightAccessory={
        <>
            <button className="icon-btn" onClick={onClear} title={t('clearPresetsButton')}>
                <XIcon />
            </button>
            <button className="icon-btn" aria-expanded={!isCollapsed}>
                <ChevronUpIcon style={{ transform: isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)' }} />
            </button>
        </>
      }
    >
      {!isCollapsed && (
        <>
          {isLoading ? (
            <LoadingSpinner />
          ) : error ? (
            <div style={{ color: '#f87171', padding: '1rem', textAlign: 'center' }}>
              <strong>Error:</strong> {error}
            </div>
          ) : presets && presets.length > 0 ? (
            <div className="presets-grid">
              {presets.map((preset) => (
                <div key={preset.category} className="form-group">
                  <label htmlFor={`preset-${preset.category}`} className="form-label">{preset.category}</label>
                  <select
                    id={`preset-${preset.category}`}
                    className="select-field"
                    onChange={(e) => handleSelectChange(e, preset.category)}
                    defaultValue=""
                    disabled={isIntegrating || !mainPrompt}
                  >
                    <option value="" disabled>Select an option...</option>
                    {preset.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          ) : (
             <div style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', textAlign: 'center', padding: '1rem 0' }}>
              {t('dynamicPresetsPlaceholder')}
            </div>
          )}
        </>
      )}
    </Card>
  );
};


export const ImageResultPanel = ({ image, isLoading, error, onImageClick, aspectRatio, setAspectRatio }) => {
    const { t } = useLanguage();
    
    const aspectRatioSelector = (
        <AspectRatioButtons 
            value={aspectRatio} 
            onChange={setAspectRatio} 
            disabled={isLoading}
        />
    );

    return (
        <Card title={t('imageResultTitle')} topRightAccessory={aspectRatioSelector}>
            <div className="image-result-container">
                {isLoading ? (
                    <LoadingSpinner />
                ) : error ? (
                    <span style={{ color: '#f87171', padding: '1rem', textAlign: 'center' }}>
                        <strong>Error:</strong> {error}
                    </span>
                ) : image ? (
                    <img 
                        src={image} 
                        alt="Generated result" 
                        className="generated-image"
                        onClick={onImageClick}
                    />
                ) : (
                    <span>{t('imageResultPlaceholder')}</span>
                )}
            </div>
        </Card>
    );
};

interface ImageModalProps {
    imageUrl: string;
    onClose: () => void;
    onEdit?: () => void;
    onOpenPromptGenerator?: () => void;
    onOpenPromptEnhancer?: () => void;
}

export const ImageModal: React.FC<ImageModalProps> = ({ imageUrl, onClose, onEdit, onOpenPromptGenerator, onOpenPromptEnhancer }) => {
    const { t } = useLanguage();
    
    const handleDownload = () => {
        const link = document.createElement('a');
        link.href = imageUrl;
        link.download = `ai_cosplay_${new Date().getTime()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="image-modal-backdrop" onClick={onClose}>
            <div className="image-modal-content" onClick={(e) => e.stopPropagation()}>
                <img src={imageUrl} alt="Enlarged result" className="image-modal-image" />
                <div className="image-modal-actions">
                    <div style={{display: 'flex', gap: '1rem'}}>
                        {onOpenPromptGenerator && (
                            <button className="btn btn-secondary" onClick={onOpenPromptGenerator}>
                                <SparklesIcon /> {t('openPromptGenerator')}
                            </button>
                        )}
                        {onOpenPromptEnhancer && (
                            <button className="btn btn-secondary" onClick={onOpenPromptEnhancer}>
                                <SparklesIcon /> {t('promptEnhancerTitle')}
                            </button>
                        )}
                    </div>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                        {onEdit && (
                            <button className="btn btn-secondary" onClick={onEdit}>
                                <Wand2Icon /> {t('editButton')}
                            </button>
                        )}
                        <button className="btn btn-primary" onClick={handleDownload}>
                            <DownloadIcon /> {t('downloadButton')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const PromptGeneratorModal = ({ onClose, onApply, getAiClient, initialReferenceImage }) => {
    const { t } = useLanguage();
    const imageInputRef = useRef<HTMLInputElement>(null);

    const [prompt, setPrompt] = useState('');
    const [styles, setStyles] = useState({
        cinematic: false,
        unrealEngine5: false,
        realisticPhotography: true,
        portraitPhotography: false,
        sexyStyle: false,
        sexyClothing: false,
    });
    const [weather, setWeather] = useState('');
    const [season, setSeason] = useState('');
    const [time, setTime] = useState('');
    const [length, setLength] = useState('Medium');
    const [fineDetails, setFineDetails] = useState(true);
    const [quantity, setQuantity] = useState(3);

    // New state for enhanced features
    const [referenceImage, setReferenceImage] = useState<string | null>(initialReferenceImage);
    const [customStyles, setCustomStyles] = useState<{ id: string, label: string }[]>([]);
    const [checkedCustomStyles, setCheckedCustomStyles] = useState<Record<string, boolean>>({});
    const [detailsWeight, setDetailsWeight] = useState(1.0);
    const [mainPromptWeight, setMainPromptWeight] = useState(1.0);
    const [isRecognizingImage, setIsRecognizingImage] = useState(false);
    
    // State for AI generation
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [generatedPrompts, setGeneratedPrompts] = useState<string[]>([]);

    const handleStyleChange = (styleKey) => {
        setStyles(prev => ({ ...prev, [styleKey]: !prev[styleKey] }));
    };

    const handleUploadClick = () => imageInputRef.current?.click();

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setReferenceImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setReferenceImage(null);
        if (imageInputRef.current) {
            imageInputRef.current.value = "";
        }
    };

    const handleRecognizeImage = async () => {
        if (!referenceImage || isRecognizingImage) return;

        setIsRecognizingImage(true);
        setError(null);

        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not available.");

            const { mimeType, data } = dataUrlToBlob(referenceImage);
            if (!mimeType || !data) {
                throw new Error("Invalid reference image format.");
            }

            const imagePart = {
                inlineData: { mimeType, data },
            };
            
            const textPart = {
                text: "Analyze this image in detail. Provide a rich and descriptive paragraph that captures the main subject, their appearance (clothing, expression, pose), the environment or background, the lighting, and the overall mood or style. The description should be comprehensive enough to be used as a foundation for generating a similar or enhanced image. Focus on visual details. Do not add any preamble or explanation, just provide the description."
            };

            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [imagePart, textPart] },
            });

            setPrompt(response.text.trim());

        } catch (err) {
            console.error("Error recognizing image:", err);
            setError((err as Error).message || "Failed to recognize image.");
        } finally {
            setIsRecognizingImage(false);
        }
    };

    const handleAddCustomStyle = () => {
        const label = window.prompt(t('enterStylePrompt'));
        if (label && label.trim()) {
            const newStyle = { id: `custom_${Date.now()}`, label: label.trim() };
            setCustomStyles(prev => [...prev, newStyle]);
            setCheckedCustomStyles(prev => ({ ...prev, [newStyle.id]: true }));
        }
    };

    const handleRemoveCustomStyle = (idToRemove: string) => {
        setCustomStyles(prev => prev.filter(style => style.id !== idToRemove));
        setCheckedCustomStyles(prev => {
            const newState = { ...prev };
            delete newState[idToRemove];
            return newState;
        });
    };

    const handleCustomStyleChange = (id: string) => {
        setCheckedCustomStyles(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const handleGenerate = async () => {
        setIsGenerating(true);
        setError(null);
        setGeneratedPrompts([]);

        const selectedStyles = Object.entries(styles)
            .filter(([_, isSelected]) => isSelected)
            .map(([key]) => key.replace(/([A-Z0-9])/g, ' $1').replace(/^./, (str) => str.toUpperCase()));
        
        const selectedCustomStyles = customStyles
            .filter(style => checkedCustomStyles[style.id])
            .map(style => style.label);
        
        const allStyles = [...selectedStyles, ...selectedCustomStyles];

        // 1. Build the common prompt components text
        let promptComponentsText = "";
        let weightedPrompt = prompt.trim();
        if (mainPromptWeight !== 1.0 && weightedPrompt) {
            weightedPrompt = `(${weightedPrompt}:${mainPromptWeight.toFixed(1)})`;
        }
        
        const mainConceptKey = referenceImage ? 'Main Concept (to be combined with the image)' : 'Main Concept';
        if (weightedPrompt) {
            promptComponentsText += `- ${mainConceptKey}: "${weightedPrompt}"\n`;
        }

        if (allStyles.length > 0) {
            promptComponentsText += `- Reinforcement Styles to Emphasize: ${allStyles.join(', ')}. Find keywords related to these styles in your output and add weights to them.\n`;
        }

        const options = [weather, season, time].filter(Boolean);
        if(options.length > 0) {
            promptComponentsText += `- Additional Options: ${options.join(', ')}\n`;
        }

        if (length && length !== 'Medium') {
            promptComponentsText += `- Desired Length/Detail: ${length}\n`;
        }

        if (fineDetails) {
            promptComponentsText += `- Fine Details: (Also emphasize fine details with a weight of ${detailsWeight.toFixed(1)} on relevant keywords)\n`;
        }
        
        const outputFormat = `
**Output Format:**
Return ONLY a JSON object with a single key "prompts", which is an array of ${quantity} strings. Do not include any other text, markdown formatting, or explanations. Each string in the array is a complete, ready-to-use prompt.

**Example of weighted output:** "A warrior in a dark forest, (cinematic lighting:1.2), volumetric fog, (hyperdetailed armor:1.3), 8k, photorealistic."
`;

        // 2. Prepare contents for the API call based on whether an image is present
        let contents;
        if (referenceImage) {
            const { mimeType, data } = dataUrlToBlob(referenceImage);
            if (!mimeType || !data) {
                setError("Invalid reference image format.");
                setIsGenerating(false);
                return;
            }
            const imagePart = { inlineData: { mimeType, data } };
            
            const imageAwarePrompt = `You are an expert prompt engineer and creative storyteller. Your task is to generate ${quantity} creative, detailed image prompts or short story descriptions.

**CRITICAL INSTRUCTION:** First, deeply analyze the provided reference image. Then, fuse the visual elements, mood, and subject from the image with the components below to create your descriptions. The final output should feel like a natural evolution or re-interpretation of the image, not just a description of it.

**Core Instruction:** For each generated prompt, you MUST intelligently apply weighting syntax \`(keyword:weight)\` to terms that align with the requested 'Reinforcement Styles'.

**Components:**
${promptComponentsText}
${outputFormat}
`;
            contents = { parts: [imagePart, { text: imageAwarePrompt }] };

        } else {
            const textOnlyPrompt = `You are an expert prompt engineer. Your task is to generate ${quantity} creative, detailed image prompts based on a set of components.

**Core Instruction:** For each generated prompt, you MUST intelligently apply weighting syntax \`(keyword:weight)\` to terms that align with the requested 'Reinforcement Styles'.

**Components:**
${promptComponentsText}
${outputFormat}
`;
            contents = textOnlyPrompt;
        }

        // 3. Make the API call
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not available.");
            const { Type } = await import('@google/genai');
            
            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: contents,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            prompts: {
                                type: Type.ARRAY,
                                description: "An array of generated prompt strings.",
                                items: { type: Type.STRING }
                            }
                        },
                        required: ["prompts"]
                    }
                }
            });
            
            const result = JSON.parse(response.text);
            setGeneratedPrompts(result.prompts || []);

        } catch (err) {
            console.error("Error generating descriptions:", err);
            setError((err as Error).message || "An unknown error occurred.");
        } finally {
            setIsGenerating(false);
        }
    };

    const styleOptions: {key: keyof typeof styles, labelKey: TranslationKey}[] = [
        { key: 'cinematic', labelKey: 'styleCinematic' },
        { key: 'unrealEngine5', labelKey: 'styleUnrealEngine5' },
        { key: 'realisticPhotography', labelKey: 'styleRealisticPhotography' },
        { key: 'portraitPhotography', labelKey: 'stylePortraitPhotography' },
        { key: 'sexyStyle', labelKey: 'styleSexyStyle' },
        { key: 'sexyClothing', labelKey: 'styleSexyClothing' },
    ];
    
    const weatherOptions: {value: string, labelKey: TranslationKey}[] = [
        { value: 'Sunny', labelKey: 'weatherSunny' },
        { value: 'Cloudy', labelKey: 'weatherCloudy' },
        { value: 'Rainy', labelKey: 'weatherRainy' },
        { value: 'Snowy', labelKey: 'weatherSnowy' },
        { value: 'Stormy', labelKey: 'weatherStormy' },
    ];

    const seasonOptions: {value: string, labelKey: TranslationKey}[] = [
        { value: 'Spring', labelKey: 'seasonSpring' },
        { value: 'Summer', labelKey: 'seasonSummer' },
        { value: 'Autumn', labelKey: 'seasonAutumn' },
        { value: 'Winter', labelKey: 'seasonWinter' },
    ];

    const timeOptions: {value: string, labelKey: TranslationKey}[] = [
        { value: 'Morning', labelKey: 'timeMorning' },
        { value: 'Noon', labelKey: 'timeNoon' },
        { value: 'Afternoon', labelKey: 'timeAfternoon' },
        { value: 'Evening', labelKey: 'timeEvening' },
        { value: 'Night', labelKey: 'timeNight' },
        { value: 'Dawn', labelKey: 'timeDawn' },
        { value: 'Dusk', labelKey: 'timeDusk' },
        { value: 'Golden Hour', labelKey: 'timeGoldenHour' },
        { value: 'Blue Hour', labelKey: 'timeBlueHour' },
    ];
        
    const lengthOptions: {value: string, labelKey: TranslationKey}[] = [
        { value: 'Short', labelKey: 'lengthShort' },
        { value: 'Medium', labelKey: 'lengthMedium' },
        { value: 'Long', labelKey: 'lengthLong' },
        { value: 'Ultra-Detailed', labelKey: 'lengthUltraDetailed' },
    ];

    return (
        <div className="prompt-generator-modal-backdrop">
            <div className="prompt-generator-modal-content">
                <header className="prompt-generator-modal-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <h3>{t('promptGeneratorTitle')}</h3>
                        <input
                            type="file"
                            ref={imageInputRef}
                            onChange={handleFileChange}
                            style={{ display: 'none' }}
                            accept="image/png, image/jpeg"
                        />
                        {!referenceImage ? (
                            <button className="btn btn-secondary" style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }} onClick={handleUploadClick}>
                                {t('uploadReference')}
                            </button>
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <span style={{ color: '#4ade80', fontSize: '0.875rem', fontWeight: 500 }}>{t('imageUploaded')}</span>
                                 <button 
                                    className="btn btn-secondary" 
                                    style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }} 
                                    onClick={handleRecognizeImage}
                                    disabled={isRecognizingImage}
                                >
                                    {isRecognizingImage ? t('recognizingImage') : t('recognizeImage')}
                                </button>
                                <button className="icon-btn" onClick={handleRemoveImage} title={t('removeReference')}>
                                    <XIcon />
                                </button>
                            </div>
                        )}
                    </div>
                    <button className="icon-btn" onClick={onClose} aria-label="Close">
                        <XIcon />
                    </button>
                </header>
                <div className="prompt-generator-modal-body">
                    <textarea 
                        className="textarea-field"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        rows={4}
                        placeholder="Describe a concept or use 'Recognize Image'..."
                    />

                    <div className="form-section">
                        <Slider
                            label={t('mainPromptWeight')}
                            value={mainPromptWeight}
                            setValue={setMainPromptWeight}
                            min={0.5}
                            max={2.0}
                            step={0.1}
                        />
                    </div>
                    
                    <div className="form-section">
                        <h4>{t('reinforcementStyles')}</h4>
                        <div className="modal-checkbox-grid">
                            {styleOptions.map(opt => (
                                <div className="modal-checkbox-item" key={opt.key}>
                                    <Checkbox 
                                        label={t(opt.labelKey)}
                                        checked={styles[opt.key]}
                                        onChange={() => handleStyleChange(opt.key)}
                                        disabled={false}
                                    />
                                </div>
                            ))}
                            {customStyles.map(style => (
                                <div key={style.id} className="modal-checkbox-item" style={{padding: '0 0.75rem'}}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                                        <Checkbox
                                            label={style.label}
                                            checked={!!checkedCustomStyles[style.id]}
                                            onChange={() => handleCustomStyleChange(style.id)}
                                            disabled={false}
                                        />
                                        <button className="icon-btn" onClick={() => handleRemoveCustomStyle(style.id)}>
                                            <XIcon />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button className="btn btn-secondary" onClick={handleAddCustomStyle} style={{ marginTop: '0.75rem' }}>
                            <PlusIcon /> {t('addStyle')}
                        </button>
                    </div>

                    <div className="form-section">
                        <h4>{t('additionalOptions')}</h4>
                        <div className="modal-options-grid">
                            <select className="select-field" value={weather} onChange={(e) => setWeather(e.target.value)}>
                                <option value="">{t('optWeather')}</option>
                                {weatherOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>
                                ))}
                            </select>
                            <select className="select-field" value={season} onChange={(e) => setSeason(e.target.value)}>
                                <option value="">{t('optSeason')}</option>
                                {seasonOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>
                                ))}
                            </select>
                            <select className="select-field" value={time} onChange={(e) => setTime(e.target.value)}>
                                <option value="">{t('optTime')}</option>
                                {timeOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    
                    <div className="form-section">
                         <h4>{t('length')}</h4>
                         <div className="modal-length-selector">
                            {lengthOptions.map(opt => (
                                <button 
                                    key={opt.value}
                                    className={`length-option ${length === opt.value ? 'active' : ''}`}
                                    onClick={() => setLength(opt.value)}
                                >
                                    {t(opt.labelKey)}
                                </button>
                            ))}
                         </div>
                    </div>

                    <div className="modal-footer-options">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', flex: '1 1 220px' }}>
                            <Checkbox 
                                label={t('addFineDetails')}
                                checked={fineDetails}
                                onChange={(e) => setFineDetails(e.target.checked)}
                                disabled={false}
                            />
                            {fineDetails && (
                                <div style={{paddingLeft: '1.5rem'}}>
                                    <Slider
                                        label={t('weight')}
                                        value={detailsWeight}
                                        setValue={setDetailsWeight}
                                        min={0.5}
                                        max={2.0}
                                        step={0.1}
                                    />
                                </div>
                            )}
                        </div>
                        <div className="quantity-input-container" style={{flex: '1 1 150px'}}>
                            <label htmlFor="quantity">{t('quantity')}</label>
                            <input 
                                type="number" 
                                id="quantity"
                                className="input-field"
                                value={quantity}
                                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10)) || 1)}
                                min="1"
                            />
                        </div>
                    </div>

                     {isGenerating && <LoadingSpinner />}
                    {error && <div style={{ color: '#f87171', padding: '1rem', textAlign: 'center', background: 'rgba(248, 113, 113, 0.1)', border: '1px solid #f87171', borderRadius: '0.5rem', marginTop: '1rem' }}><strong>Error:</strong> {error}</div>}

                    {generatedPrompts.length > 0 && !isGenerating && (
                        <div className="form-section" style={{marginTop: '1rem'}}>
                            <h4>{t('generatedResultsTitle')}</h4>
                            <div className="results-list" style={{maxHeight: '200px', borderTop: 'none', paddingTop: 0, overflowY: 'auto'}}>
                                {generatedPrompts.map((p, index) => (
                                    <div key={index} className="result-item" style={{cursor: 'pointer'}} onClick={() => onApply(p)}>
                                        <p className="result-item-description">{p}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
                <footer className="prompt-generator-modal-footer">
                     <button className="btn btn-primary" onClick={handleGenerate} disabled={isGenerating}>
                        {isGenerating ? t('generatingDescriptions') : t('generateDescriptions')}
                     </button>
                </footer>
            </div>
        </div>
    );
};

export const PromptEnhancerModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onApply: (prompt: string) => void;
  initialPrompt: string;
}> = ({ isOpen, onClose, onApply, initialPrompt }) => {
    const { t } = useLanguage();
    const [currentPrompt, setCurrentPrompt] = useState(initialPrompt);

    useEffect(() => {
        setCurrentPrompt(initialPrompt);
    }, [initialPrompt]);

    const handleApplyPreset = (preset: string) => {
        setCurrentPrompt(prev => {
            if (!prev.trim()) return preset;
            if (prev.trim().endsWith(',')) {
                return `${prev.trim()} ${preset}`;
            }
            return `${prev.trim()}, ${preset}`;
        });
    };
    
    const handleApplyAndClose = () => {
        onApply(currentPrompt);
    };
    
    const enhancerPresets: Record<string, string[]> = {
        enhancerCat_rendering: ["photorealistic", "hyperdetailed", "8k resolution", "Unreal Engine 5", "V-Ray render", "octane render", "trending on ArtStation"],
        enhancerCat_lighting: ["cinematic lighting", "volumetric lighting", "god rays", "softbox lighting", "rim lighting", "studio lighting", "dramatic lighting"],
        enhancerCat_camera: ["long shot", "medium shot", "close-up", "Dutch angle", "low angle", "high angle", "bokeh", "wide angle lens", "85mm lens"],
        enhancerCat_character: ["detailed face", "intricate details", "beautiful eyes", "perfect anatomy", "dynamic pose", "looking at viewer"],
        enhancerCat_skinAndFabric: ["detailed skin texture", "glowing skin", "silk fabric", "worn leather", "heavy wool", "intricate embroidery"],
        enhancerCat_environment: ["dramatic environment", "fantasy landscape", "cyberpunk city", "post-apocalyptic ruins", "lush jungle", "steampunk city"],
    };

    if (!isOpen) return null;

    return (
        <div className="prompt-generator-modal-backdrop" onClick={onClose}>
            <div className="prompt-generator-modal-content" onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('promptEnhancerTitle')}</h3>
                    <button className="icon-btn" onClick={onClose} aria-label={t('closeButton')}>
                        <XIcon />
                    </button>
                </header>
                <div className="prompt-generator-modal-body" style={{maxHeight: '70vh', overflowY: 'auto'}}>
                    <textarea 
                        className="textarea-field"
                        value={currentPrompt}
                        onChange={(e) => setCurrentPrompt(e.target.value)}
                        rows={5}
                    />
                    <div className="presets-container" style={{ marginTop: '1rem' }}>
                        {(Object.keys(enhancerPresets) as TranslationKey[]).map((categoryKey) => (
                            <div key={categoryKey} className="form-section">
                                <h4>{t(categoryKey)}</h4>
                                <div className="prompt-templates-grid">
                                    {enhancerPresets[categoryKey].map(preset => (
                                        <button key={preset} className="btn btn-secondary preset-tag" onClick={() => handleApplyPreset(preset)}>
                                            <PlusIcon /> {preset}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                    <button className="btn btn-primary" onClick={handleApplyAndClose}>{t('applyButton')}</button>
                </footer>
            </div>
        </div>
    );
};

const CopyButton = ({ textToCopy }) => {
    const { t } = useLanguage();
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(textToCopy).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    return (
        <button className="btn btn-secondary" onClick={handleCopy} style={{padding: '0.25rem 0.75rem', fontSize: '0.75rem'}}>
            {copied ? <>{t('copiedButton')}</> : <><CopyIcon /> {t('copyButton')}</>}
        </button>
    );
};

const JsonResultModal = ({ results, onClose }) => {
    const { t } = useLanguage();
    if (!results) return null;

    return (
        <div className="prompt-generator-modal-backdrop" onClick={onClose}>
            <div className="prompt-generator-modal-content" style={{maxWidth: '700px'}} onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('jsonGeneratedOutput')}</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="prompt-generator-modal-body" style={{maxHeight: '70vh'}}>
                    <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
                    {results.map((res, index) => {
                         let prettyJson = res;
                         try {
                            prettyJson = JSON.stringify(JSON.parse(res), null, 2);
                         } catch (e) {
                            // It's not valid JSON, just show as is
                         }
                         return (
                            <div key={index} className="result-item" style={{padding: '0.75rem'}}>
                                <div className="result-item-header" style={{marginBottom: '0.25rem'}}>
                                    <h4 className="result-item-title">Result {index + 1}</h4>
                                    <CopyButton textToCopy={prettyJson} />
                                </div>
                                <pre style={{
                                    backgroundColor: 'var(--bg-color)',
                                    borderRadius: '0.5rem',
                                    padding: '0.75rem',
                                    maxHeight: '250px',
                                    overflowY: 'auto',
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-all',
                                    fontFamily: 'monospace',
                                    fontSize: '0.875rem'
                                }}>
                                    <code>{prettyJson}</code>
                                </pre>
                            </div>
                         );
                    })}
                    </div>
                </div>
                 <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-primary" onClick={onClose}>{t('closeButton')}</button>
                </footer>
            </div>
        </div>
    );
};

const LearnModal = ({ onLearn, onClose }) => {
    const { t } = useLanguage();
    const [jsonInput, setJsonInput] = useState('');
    
    const handleLearnClick = () => {
        if (jsonInput.trim()) {
            onLearn(jsonInput);
        }
    };

    return (
        <div className="prompt-generator-modal-backdrop" style={{zIndex: 1050}}>
             <div className="prompt-generator-modal-content" onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('jsonLearnFromReference')}</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="prompt-generator-modal-body">
                    <textarea
                        className="textarea-field"
                        rows={12}
                        value={jsonInput}
                        onChange={(e) => setJsonInput(e.target.value)}
                        placeholder={t('jsonLearnPlaceholder')}
                    />
                </div>
                <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                    <button className="btn btn-primary" onClick={handleLearnClick} disabled={!jsonInput.trim()}>{t('jsonLearn')}</button>
                </footer>
            </div>
        </div>
    );
};

const JsonFrameSelectorModal: React.FC<{
    mediaFile: File;
    onClose: () => void;
    onFrameSelected: (frameDataUrl: string) => void;
}> = ({ mediaFile, onClose, onFrameSelected }) => {
    const { t } = useLanguage();
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [isExtracting, setIsExtracting] = useState(true);
    const [extractedFrames, setExtractedFrames] = useState<string[]>([]);
    const [selectedFrameIndex, setSelectedFrameIndex] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const extractFrames = useCallback(async () => {
        setIsExtracting(true);
        setError(null);
        try {
            if (mediaFile.type.startsWith('video/')) {
                const video = videoRef.current;
                const canvas = canvasRef.current;
                if (!video || !canvas) throw new Error("Video elements not ready.");

                video.src = URL.createObjectURL(mediaFile);
                await new Promise<void>((resolve, reject) => {
                    video.onloadedmetadata = () => resolve();
                    video.onerror = reject;
                });

                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error("Canvas context not available.");

                const frames: string[] = [];
                const durationToProcess = Math.min(video.duration, 10);
                const numFramesToExtract = 30; // Extract up to 30 frames from the first 10s
                const interval = durationToProcess > 0 ? durationToProcess / numFramesToExtract : 0;
                
                for (let i = 0; i < numFramesToExtract; i++) {
                    video.currentTime = i * interval;
                    await new Promise(resolve => { video.onseeked = resolve; });
                    
                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;
                    ctx.drawImage(video, 0, 0);
                    frames.push(canvas.toDataURL('image/jpeg', 0.8));
                }
                setExtractedFrames(frames);

            } else if (mediaFile.type === 'image/gif') {
                const arrayBuffer = await mediaFile.arrayBuffer();
                const gif = parseGIF(arrayBuffer);
                const framesInfo = decompressFrames(gif, true);
                
                const tempCanvas = document.createElement('canvas');
                const tempCtx = tempCanvas.getContext('2d');
                if (!tempCtx) throw new Error("No canvas context");

                const frameDataUrls: string[] = [];
                for (const frame of framesInfo) {
                    tempCanvas.width = frame.dims.width;
                    tempCanvas.height = frame.dims.height;
                    const imageData = tempCtx.createImageData(frame.dims.width, frame.dims.height);
                    imageData.data.set(frame.patch);
                    tempCtx.putImageData(imageData, 0, 0);
                    frameDataUrls.push(tempCanvas.toDataURL('image/png'));
                }
                setExtractedFrames(frameDataUrls);
            }
        } catch (e) {
            console.error(e);
            setError("Failed to extract frames from the media file.");
        } finally {
            setIsExtracting(false);
        }
    }, [mediaFile]);

    useEffect(() => {
        extractFrames();
    }, [extractFrames]);

    const handleConfirm = () => {
        if (selectedFrameIndex !== null && extractedFrames[selectedFrameIndex]) {
            onFrameSelected(extractedFrames[selectedFrameIndex]);
        }
    };

    return (
        <div className="prompt-generator-modal-backdrop" style={{ zIndex: 1100 }} onClick={onClose}>
            <div className="prompt-generator-modal-content" style={{ maxWidth: '1000px', height: '80vh' }} onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>Select a Frame</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="prompt-generator-modal-body" style={{ flexGrow: 1, overflowY: 'auto' }}>
                    {isExtracting ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                            <LoadingSpinner />
                            <p style={{ marginTop: '1rem' }}>Extracting frames...</p>
                        </div>
                    ) : error ? (
                        <p style={{ color: '#f87171', textAlign: 'center' }}>{error}</p>
                    ) : (
                        <div className="frame-distillation-grid">
                            {extractedFrames.map((frame, index) => (
                                <div
                                    key={index}
                                    className={`frame-item ${selectedFrameIndex === index ? 'selected' : ''}`}
                                    onClick={() => setSelectedFrameIndex(index)}
                                >
                                    <img src={frame} alt={`Frame ${index + 1}`} />
                                    {selectedFrameIndex === index && (
                                        <div className="frame-checkbox">
                                            <CheckIcon />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                    <video ref={videoRef} style={{ display: 'none' }} muted playsInline></video>
                    <canvas ref={canvasRef} style={{ display: 'none' }}></canvas>
                </div>
                <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                    <button className="btn btn-primary" onClick={handleConfirm} disabled={selectedFrameIndex === null}>
                        Confirm
                    </button>
                </footer>
            </div>
        </div>
    );
};

const JsonDiffModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (deletePrompt: string, addPrompt: string) => void;
    referenceImage: string;
    initialDeletePrompt: string;
    initialAddPrompt: string;
}> = ({ isOpen, onClose, onConfirm, referenceImage, initialDeletePrompt, initialAddPrompt }) => {
    const { t } = useLanguage();
    const [deletePrompt, setDeletePrompt] = useState(initialDeletePrompt);
    const [addPrompt, setAddPrompt] = useState(initialAddPrompt);

    useEffect(() => {
        if (isOpen) {
            setDeletePrompt(initialDeletePrompt);
            setAddPrompt(initialAddPrompt);
        }
    }, [initialDeletePrompt, initialAddPrompt, isOpen]);

    const handleConfirm = () => {
        onConfirm(deletePrompt, addPrompt);
    };

    if (!isOpen) return null;

    return (
        <div className="prompt-generator-modal-backdrop" style={{ zIndex: 1150 }} onClick={onClose}>
            <div className="prompt-generator-modal-content" style={{ maxWidth: '900px', maxHeight: '90vh' }} onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>JSON Image Instructions</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="prompt-generator-modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <h4>Reference Image</h4>
                        <img src={referenceImage} alt="Reference" style={{ width: '100%', borderRadius: '0.5rem', objectFit: 'contain', maxHeight: '50vh' }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                        <div className="form-group">
                            <label className="form-label" style={{ color: '#f87171' }}>Remove from Image</label>
                            <p className="form-hint" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>Describe elements to exclude from the generated JSON.</p>
                            <textarea
                                className="textarea-field"
                                rows={6}
                                value={deletePrompt}
                                onChange={(e) => setDeletePrompt(e.target.value)}
                                placeholder="e.g., remove the person's hat, ignore the background buildings..."
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label" style={{ color: '#4ade80' }}>Add to Image</label>
                            <p className="form-hint" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>Describe new elements to include in the generated JSON.</p>
                            <textarea
                                className="textarea-field"
                                rows={6}
                                value={addPrompt}
                                onChange={(e) => setAddPrompt(e.target.value)}
                                placeholder="e.g., add a futuristic helmet, change the setting to a forest at night..."
                            />
                        </div>
                    </div>
                </div>
                <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                    <button className="btn btn-primary" onClick={handleConfirm}>Confirm Instructions</button>
                </footer>
            </div>
        </div>
    );
};

const AddStylePresetModal = ({ onAdd, onClose }) => {
    const [newStyle, setNewStyle] = useState('');
    return (
        <div className="prompt-generator-modal-backdrop" style={{zIndex: 1150}}>
             <div className="prompt-generator-modal-content" style={{maxWidth: '400px'}} onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>Add Custom Style Preset</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="prompt-generator-modal-body">
                    <input
                        type="text"
                        className="input-field"
                        value={newStyle}
                        onChange={e => setNewStyle(e.target.value)}
                        placeholder="Enter new style name..."
                        autoFocus
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && newStyle.trim()) {
                                e.preventDefault();
                                onAdd(newStyle);
                            }
                        }}
                    />
                </div>
                <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={() => onAdd(newStyle)} disabled={!newStyle.trim()}>Add</button>
                </footer>
            </div>
        </div>
    );
};

export const JsonGeneratorModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  getAiClient: () => Promise<GoogleGenAI | null>;
}> = ({ isOpen, onClose, getAiClient }) => {
    const { t } = useLanguage();
    const fileInputRef = useRef<HTMLInputElement>(null);

    // State
    const [referenceImage, setReferenceImage] = useState<string | null>(null);
    const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
    const [customStyle, setCustomStyle] = useState('');
    const [detailLevel, setDetailLevel] = useState(15);
    const [quantity, setQuantity] = useState(1);
    const [learnedPrompts, setLearnedPrompts] = useState<{ id: number; name: string; content: string; enabled: boolean; }[]>([]);
    const [fusionInput, setFusionInput] = useState('');
    const [generateStoryboard, setGenerateStoryboard] = useState(false);
    const [generateStory, setGenerateStory] = useState(false);
    const [fuzzyPrompt, setFuzzyPrompt] = useState('');
    const [customLenses, setCustomLenses] = useState<string[]>([]);
    const [customLensInput, setCustomLensInput] = useState('');
    const [userStylePresets, setUserStylePresets] = useState<string[]>([]);
    
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const [isLearnModalOpen, setIsLearnModalOpen] = useState(false);
    const [isResultModalOpen, setIsResultModalOpen] = useState(false);
    const [generatedJson, setGeneratedJson] = useState<string[] | null>(null);
    const [learnSuccess, setLearnSuccess] = useState(false);
    const [frameSelectorState, setFrameSelectorState] = useState<{ isOpen: boolean; file: File | null }>({ isOpen: false, file: null });

    const [isDiffModalOpen, setIsDiffModalOpen] = useState(false);
    const [deletePrompt, setDeletePrompt] = useState('');
    const [addPrompt, setAddPrompt] = useState('');
    const [isAddStyleModalOpen, setIsAddStyleModalOpen] = useState(false);

    useEffect(() => {
        if (isOpen) {
            try {
                const savedStyles = localStorage.getItem('jsonUserStylePresets');
                if (savedStyles) {
                    setUserStylePresets(JSON.parse(savedStyles));
                }
            } catch (e) {
                console.error("Failed to load user style presets", e);
            }
        }
    }, [isOpen]);

    useEffect(() => {
        try {
            localStorage.setItem('jsonUserStylePresets', JSON.stringify(userStylePresets));
        } catch (e) {
            console.error("Failed to save user style presets", e);
        }
    }, [userStylePresets]);


    // Style presets from translations
    const stylePresets = [
        { key: 'jsonStyle_cosplay', value: t('jsonStyle_cosplay') },
        { key: 'jsonStyle_hyperreal', value: t('jsonStyle_hyperreal') },
        { key: 'jsonStyle_jp_photo', value: t('jsonStyle_jp_photo') },
        { key: 'jsonStyle_jp_fashion', value: t('jsonStyle_jp_fashion') },
        { key: 'jsonStyle_us_photo', value: t('jsonStyle_us_photo') },
        { key: 'jsonStyle_master', value: t('jsonStyle_master') },
    ];
    
    // Handlers
    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setError(null);

        if (file.type.startsWith('video/') || file.type === 'image/gif') {
            setFrameSelectorState({ isOpen: true, file });
        } else {
            const reader = new FileReader();
            reader.onloadend = () => {
                setReferenceImage(reader.result as string);
                setIsDiffModalOpen(true);
            };
            reader.onerror = () => {
                 setError("Failed to read image file.");
            }
            reader.readAsDataURL(file);
        }
    };
    
    const handleFrameSelected = (frameDataUrl: string) => {
        setReferenceImage(frameDataUrl);
        setFrameSelectorState({ isOpen: false, file: null });
        setIsDiffModalOpen(true);
    };

    const handleRemoveImage = () => {
        setReferenceImage(null);
        setDeletePrompt('');
        setAddPrompt('');
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleDiffConfirm = (newDeletePrompt: string, newAddPrompt: string) => {
        setDeletePrompt(newDeletePrompt);
        setAddPrompt(newAddPrompt);
        setIsDiffModalOpen(false);
    };

    const toggleStyle = (styleValue: string) => {
        setSelectedStyles(prev => 
            prev.includes(styleValue) 
                ? prev.filter(s => s !== styleValue) 
                : [...prev, styleValue]
        );
    };

    const handleAddCustomStyle = () => {
        if (customStyle.trim() && !selectedStyles.includes(customStyle.trim())) {
            setSelectedStyles(prev => [...prev, customStyle.trim()]);
            setCustomStyle('');
        }
    };

    const handleLearn = (learnedJson: string) => {
        setLearnedPrompts(prev => {
            const newFusion = {
                id: Date.now(),
                name: `Fusion ${prev.length + 1}`,
                content: learnedJson,
                enabled: true,
            };
            return [...prev, newFusion];
        });
        setIsLearnModalOpen(false);
        setLearnSuccess(true);
        setTimeout(() => setLearnSuccess(false), 2500);
    };

    const toggleFusion = (id: number) => {
        setLearnedPrompts(prev => 
            prev.map(p => p.id === id ? { ...p, enabled: !p.enabled } : p)
        );
    };

    const handleGenerate = async () => {
        setIsLoading(true);
        setError(null);
        setGeneratedJson(null);
        
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI client not available.");
            const { Type } = await import('@google/genai');

            const allSelectedStyles = [...selectedStyles];

            const finalPromptParts: (string | { inlineData: { mimeType: string; data: string } })[] = [];

            finalPromptParts.push(`You are an expert AI prompt engineer specializing in creating structured JSON prompts for image generation models. Your task is to generate ${quantity} detailed and creative JSON prompts based on the provided context.`);

            if (fuzzyPrompt.trim()) {
                finalPromptParts.push(`**Fuzzy Prompt:** Generate JSON based on the following idea or sentence: "${fuzzyPrompt.trim()}"`);
            }

            if (referenceImage) {
                const { mimeType, data } = dataUrlToBlob(referenceImage);
                if (!mimeType || !data) throw new Error("Invalid reference image format.");
                finalPromptParts.push({ inlineData: { mimeType, data } });
                finalPromptParts.push('**Context from Image:** Analyze the attached reference image for its subject, composition, colors, and overall mood. This analysis should heavily influence the generated JSON content.');

                if (deletePrompt.trim()) {
                    finalPromptParts.push(`**Remove Elements:** The final JSON should NOT include any representation of the following: "${deletePrompt.trim()}".`);
                }
                if (addPrompt.trim()) {
                    finalPromptParts.push(`**Add Elements:** The final JSON MUST be modified to include the following new elements: "${addPrompt.trim()}".`);
                }
            }

            if (allSelectedStyles.length > 0) {
                finalPromptParts.push(`**Style Directives:** The final JSON MUST be strongly influenced by the following styles: ${allSelectedStyles.join(', ')}. These styles should be reflected in the JSON structure and values, potentially under keys like "style", "art_style", or "photography_details".`);
            }

            finalPromptParts.push(`**Detail Level:** The complexity and length of each generated JSON should be at a level of ${detailLevel} out of 30. A higher number means more nested objects, more properties, and more descriptive values.`);
            
            if (customLenses.length > 0) {
                finalPromptParts.push(`**Custom Lens/Focus:** The generated JSON content must be heavily influenced by the following focus areas: "${customLenses.join(', ')}".`);
            }

            if (generateStoryboard) {
                finalPromptParts.push(`**Storyboard Requirement:** Each generated JSON object MUST include a 'storyboard' key. The value should be an array of strings, where each string is a detailed description of a camera shot. The number of shots and detail should correspond to the Detail Level.`);
            }
            if (generateStory) {
                finalPromptParts.push(`**Story Requirement:** Each generated JSON object MUST include a 'story' key. The value should be a string containing a short narrative. The length and complexity of the story should be appropriate for the Detail Level.`);
            }

            const enabledFusions = learnedPrompts.filter(p => p.enabled);
            if (enabledFusions.length > 0) {
                finalPromptParts.push(`**Learning from Examples:** You have been provided with the following JSON examples (named "Fusions"). Emulate their structure, key-value pairs, and overall style. These examples are your primary guide for formatting the output.\n${enabledFusions.map(p => `--- ${p.name} ---\n${p.content}\n`).join('\n')}`);

                if (fusionInput.trim()) {
                    finalPromptParts.push(`**Intelligent Fusion Directive:** When generating the new JSON, you MUST specifically apply the structures and styles from the enabled "Fusions" to the following aspects: **${fusionInput.trim()}**. For all other aspects, you have more creative freedom, but still be inspired by the overall context.`);
                }
            }
            
            const responseSchema = {
                type: Type.OBJECT,
                properties: {
                    prompts: {
                        type: Type.ARRAY,
                        description: "An array of generated prompts, where each prompt is a stringified JSON object.",
                        items: { type: Type.STRING }
                    }
                },
                required: ["prompts"]
            };

            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: finalPromptParts.map(p => typeof p === 'string' ? { text: p } : p) },
                config: {
                    responseMimeType: "application/json",
                    responseSchema: responseSchema
                }
            });

            const result = JSON.parse(response.text);
            if (result.prompts && result.prompts.length > 0) {
                setGeneratedJson(result.prompts);
                setIsResultModalOpen(true);
            } else {
                throw new Error("AI did not return any JSON prompts.");
            }

        } catch (err) {
            setError((err as Error).message || "Failed to generate JSON.");
        } finally {
            setIsLoading(false);
        }
    };
    
    if (!isOpen) return null;

    return (
        <>
            <div className="prompt-generator-modal-backdrop" onClick={onClose}>
                <div className="prompt-generator-modal-content" style={{ maxWidth: '800px', maxHeight: '90vh' }} onClick={e => e.stopPropagation()}>
                    <header className="prompt-generator-modal-header">
                        <h3>{t('jsonGeneratorTitle')}</h3>
                        <button className="icon-btn" onClick={onClose} aria-label={t('closeButton')}><XIcon /></button>
                    </header>
                    <div className="prompt-generator-modal-body" style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem'}}>
                        {/* Left Column */}
                        <div style={{display: 'flex', flexDirection: 'column', gap: '1.5rem'}}>
                           <div className="form-group">
                                <label className="form-label">{t('jsonReferenceImage')}</label>
                                <input type="file" ref={fileInputRef} onChange={handleFileChange} style={{display: 'none'}} accept="video/mp4,video/webm,image/gif,image/webp,image/jpeg,image/png" />
                                <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
                                    <UploadIcon /> {t('uploadAndShrink')}
                                </button>
                                {referenceImage && (
                                    <div style={{ marginTop: '0.75rem' }}>
                                        <div className="image-preview-container" style={{width: '120px', position: 'relative'}}>
                                            <img src={referenceImage} alt="Reference" className="image-preview" />
                                            <button className="icon-btn btn-remove-image" onClick={handleRemoveImage}><XIcon /></button>
                                        </div>
                                        <button
                                            className="btn btn-secondary"
                                            style={{ fontSize: '0.75rem', padding: '0.25rem 0.75rem', marginTop: '0.5rem' }}
                                            onClick={() => setIsDiffModalOpen(true)}
                                        >
                                            Edit Instructions
                                        </button>
                                        {(deletePrompt || addPrompt) && (
                                            <div style={{ fontSize: '0.75rem', marginTop: '0.5rem', background: 'var(--bg-color)', padding: '0.5rem', borderRadius: '0.375rem', maxWidth: '100%' }}>
                                                {deletePrompt && <p style={{color: '#f87171', wordBreak: 'break-word'}}><strong>Remove:</strong> {deletePrompt}</p>}
                                                {addPrompt && <p style={{color: '#4ade80', wordBreak: 'break-word'}}><strong>Add:</strong> {addPrompt}</p>}
                                            </div>
                                        )}
                                    </div>
                                )}
                           </div>
                           <div className="form-group">
                                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span>{t('jsonStylePresets')}</span>
                                    <button className="icon-btn" onClick={() => setIsAddStyleModalOpen(true)} title="Add new style preset">
                                        <PlusIcon />
                                    </button>
                                </label>
                                <div className="prompt-templates-grid">
                                    {stylePresets.map(preset => (
                                        <button key={preset.key} className={`btn btn-secondary ${selectedStyles.includes(preset.value) ? 'active' : ''}`} style={{fontSize: '0.875rem', padding: '0.5rem'}} onClick={() => toggleStyle(preset.value)}>{preset.value}</button>
                                    ))}
                                    {userStylePresets.map(preset => (
                                        <div key={preset} style={{ position: 'relative' }}>
                                            <button className={`btn btn-secondary ${selectedStyles.includes(preset) ? 'active' : ''}`} style={{ fontSize: '0.875rem', padding: '0.5rem', width: '100%', paddingRight: '24px', textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} onClick={() => toggleStyle(preset)}>
                                                {preset}
                                            </button>
                                            <button
                                                className="icon-btn"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setUserStylePresets(p => p.filter(s => s !== preset));
                                                    setSelectedStyles(p => p.filter(s => s !== preset));
                                                }}
                                                style={{ position: 'absolute', top: '50%', right: '4px', transform: 'translateY(-50%)', padding: '2px' }}
                                                title={`Delete preset "${preset}"`}
                                            >
                                                <XIcon />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                           </div>
                           <div className="form-group">
                                <label className="form-label">{t('jsonCustomStyle')}</label>
                                <div style={{display: 'flex', gap: '0.5rem'}}>
                                    <input type="text" className="input-field" value={customStyle} onChange={e => setCustomStyle(e.target.value)} placeholder={t('jsonCustomStylePlaceholder')} />
                                    <button className="btn btn-secondary" onClick={handleAddCustomStyle}>{t('addStyleButton')}</button>
                                </div>
                                <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem'}}>
                                    {selectedStyles.map(s => <span key={s} className="slider-value" style={{cursor: 'pointer'}} onClick={() => toggleStyle(s)}>{s} &times;</span>)}
                                </div>
                           </div>
                        </div>
                        {/* Right Column */}
                        <div style={{display: 'flex', flexDirection: 'column', gap: '1.5rem'}}>
                             <div className="form-group">
                                <label className="form-label">Fuzzy Prompt</label>
                                <textarea
                                    className="textarea-field"
                                    rows={2}
                                    value={fuzzyPrompt}
                                    onChange={e => setFuzzyPrompt(e.target.value)}
                                    placeholder="Enter a fuzzy prompt or sentence..."
                                />
                            </div>
                            <Slider label={t('jsonDetailLevel')} value={detailLevel} setValue={setDetailLevel} min={1} max={30} step={1} />
                            <div className="form-group">
                                <label className="form-label">{t('jsonGenerationOptions')}</label>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: 'var(--bg-color)', padding: '0.75rem', borderRadius: '0.5rem' }}>
                                    <label className="checkbox-container">
                                        <input type="checkbox" className="checkbox-input" checked={generateStoryboard} onChange={e => setGenerateStoryboard(e.target.checked)} />
                                        <span className="checkbox-custom"><CheckIcon /></span>
                                        {t('jsonGenerateStoryboard')}
                                    </label>
                                    <label className="checkbox-container">
                                        <input type="checkbox" className="checkbox-input" checked={generateStory} onChange={e => setGenerateStory(e.target.checked)} />
                                        <span className="checkbox-custom"><CheckIcon /></span>
                                        {t('jsonGenerateStory')}
                                    </label>
                                </div>
                            </div>
                           <div className="form-group">
                                <label className="form-label">{t('jsonCustomLens')}</label>
                                <div style={{display: 'flex', gap: '0.5rem'}}>
                                    <input 
                                        type="text" 
                                        className="input-field" 
                                        value={customLensInput} 
                                        onChange={e => setCustomLensInput(e.target.value)} 
                                        placeholder={t('jsonCustomLensPlaceholder')}
                                    />
                                    <button className="btn btn-secondary" onClick={() => {
                                        if (customLensInput.trim() && !customLenses.includes(customLensInput.trim())) {
                                            setCustomLenses(prev => [...prev, customLensInput.trim()]);
                                            setCustomLensInput('');
                                        }
                                    }}>{t('addStyleButton')}</button>
                                </div>
                                <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem'}}>
                                    {customLenses.map(lens => (
                                        <span key={lens} className="slider-value" style={{cursor: 'pointer'}} onClick={() => setCustomLenses(prev => prev.filter(l => l !== lens))}>
                                            {lens} &times;
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {learnedPrompts.length > 0 && (
                                <div className="form-group">
                                    <label className="form-label">Learned Fusions</label>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: 'var(--bg-color)', padding: '0.75rem', borderRadius: '0.5rem' }}>
                                        {learnedPrompts.map(fusion => (
                                            <label key={fusion.id} className="checkbox-container">
                                                <input type="checkbox" className="checkbox-input" checked={fusion.enabled} onChange={() => toggleFusion(fusion.id)} />
                                                <span className="checkbox-custom"><CheckIcon /></span>
                                                {fusion.name}
                                            </label>
                                        ))}
                                    </div>
                                    <div style={{ marginTop: '0.75rem' }}>
                                        <label className="form-label" style={{fontSize: '0.75rem', color: 'var(--text-secondary)'}}>Fusion Focus</label>
                                        <input 
                                            type="text" 
                                            className="input-field" 
                                            value={fusionInput} 
                                            onChange={e => setFusionInput(e.target.value)} 
                                            placeholder="e.g., Appearance, Lighting, Pose"
                                            style={{fontSize: '0.875rem', padding: '0.5rem 0.75rem'}}
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="form-group">
                                <label className="form-label" htmlFor="json-quantity">{t('jsonQuantity')}</label>
                                <input type="number" id="json-quantity" className="input-field" value={quantity} onChange={e => setQuantity(Math.max(1, parseInt(e.target.value) || 1))} min="1" max="10" />
                            </div>
                            
                            {isLoading && <LoadingSpinner />}
                            {error && <div style={{ color: '#f87171', background: 'rgba(248, 113, 113, 0.1)', border: '1px solid #f87171', borderRadius: '0.5rem', padding: '0.75rem' }}><strong>Error:</strong> {error}</div>}
                            {learnSuccess && <div style={{ color: '#4ade80', background: 'rgba(74, 222, 128, 0.1)', border: '1px solid #4ade80', borderRadius: '0.5rem', padding: '0.75rem', textAlign: 'center' }}><strong>{t('jsonLearnSuccess')}</strong></div>}
                        </div>
                    </div>
                    <footer className="prompt-generator-modal-footer">
                        <button className="btn btn-secondary" onClick={() => setIsLearnModalOpen(true)}>
                            <BookOpenIcon /> {t('jsonLearn')}
                        </button>
                        <div style={{flexGrow: 1}}></div>
                        <button className="btn btn-secondary" onClick={onClose} disabled={isLoading}>{t('closeButton')}</button>
                        <button className="btn btn-primary" onClick={handleGenerate} disabled={isLoading}>{isLoading ? t('generatingButton') : t('generateButton')}</button>
                    </footer>
                </div>
            </div>

            {isDiffModalOpen && referenceImage && (
                <JsonDiffModal
                    isOpen={isDiffModalOpen}
                    onClose={() => setIsDiffModalOpen(false)}
                    onConfirm={handleDiffConfirm}
                    referenceImage={referenceImage}
                    initialDeletePrompt={deletePrompt}
                    initialAddPrompt={addPrompt}
                />
            )}

            {isLearnModalOpen && <LearnModal onClose={() => setIsLearnModalOpen(false)} onLearn={handleLearn} />}
            {isResultModalOpen && <JsonResultModal results={generatedJson} onClose={() => setIsResultModalOpen(false)} />}
            {frameSelectorState.isOpen && frameSelectorState.file && (
                <JsonFrameSelectorModal
                    mediaFile={frameSelectorState.file}
                    onClose={() => setFrameSelectorState({ isOpen: false, file: null })}
                    onFrameSelected={handleFrameSelected}
                />
            )}
             {isAddStyleModalOpen && <AddStylePresetModal onClose={() => setIsAddStyleModalOpen(false)} onAdd={(style) => {
                if (style.trim() && !userStylePresets.includes(style.trim())) {
                    setUserStylePresets(prev => [...prev, style.trim()]);
                }
                setIsAddStyleModalOpen(false);
            }} />}
        </>
    );
};

export const VideoMasterModal = ({ isOpen, onClose, getAiClient }) => {
    const { t } = useLanguage();
    type Tab = 'imageToStoryboard' | 'imageToStory' | 'frameToFrame' | 'videoToVideo';
    const [activeTab, setActiveTab] = useState<Tab>('imageToStoryboard');

    // Shared state
    const [mainPrompt, setMainPrompt] = useState('');
    const [duration, setDuration] = useState(4);
    const [effect, setEffect] = useState('Masterpiece');
    const [videoResult, setVideoResult] = useState<string | null>(null);
    const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
    const [videoStatus, setVideoStatus] = useState('');
    const [error, setError] = useState<string | null>(null);
    
    // Tab-specific state
    const [inputImage, setInputImage] = useState<string | null>(null);
    const [storyboardDescriptions, setStoryboardDescriptions] = useState<string[]>([]);
    const [storyboards, setStoryboards] = useState<string[]>([]);
    const [selectedStoryboard, setSelectedStoryboard] = useState<number | null>(null);
    const [isGeneratingStoryboards, setIsGeneratingStoryboards] = useState(false);
    
    const [storyLength, setStoryLength] = useState<"Short" | "Medium" | "Long">("Short");
    const [stories, setStories] = useState<string[]>([]);
    const [selectedStory, setSelectedStory] = useState<number | null>(null);
    const [isGeneratingStories, setIsGeneratingStories] = useState(false);
    
    const [startFrame, setStartFrame] = useState<string | null>(null);
    const [endFrame, setEndFrame] = useState<string | null>(null);

    const [inputVideo, setInputVideo] = useState<string | null>(null);
    const [extendStoryPrompt, setExtendStoryPrompt] = useState('');

    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleReset = () => {
        // Reset all states
        setMainPrompt(''); setDuration(4); setEffect('Masterpiece'); setVideoResult(null);
        setIsGeneratingVideo(false); setVideoStatus(''); setError(null);
        setInputImage(null); setStoryboardDescriptions([]); setStoryboards([]);
        setSelectedStoryboard(null); setIsGeneratingStoryboards(false);
        setStoryLength("Short"); setStories([]); setSelectedStory(null); setIsGeneratingStories(false);
        setStartFrame(null); setEndFrame(null);
        setInputVideo(null); setExtendStoryPrompt('');
    };

    useEffect(() => {
        handleReset();
    }, [activeTab]);
    
    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>, target: 'inputImage' | 'startFrame' | 'endFrame' | 'inputVideo') => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const result = reader.result as string;
                switch(target) {
                    case 'inputImage': setInputImage(result); break;
                    case 'startFrame': setStartFrame(result); break;
                    case 'endFrame': setEndFrame(result); break;
                    case 'inputVideo': setInputVideo(result); break;
                }
            };
            reader.readAsDataURL(file);
        }
    };
    
    const anyGenerationInProgress = isGeneratingStoryboards || isGeneratingStories || isGeneratingVideo;

    // --- Tab 1: Image to Storyboard Logic ---
    const handleGenerateStoryboards = async () => {
        if (!inputImage) return;
        setIsGeneratingStoryboards(true);
        setError(null);
        setStoryboards([]);
        setStoryboardDescriptions([]);
        setSelectedStoryboard(null);

        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not available.");
            const { Type } = await import('@google/genai');

            const { mimeType, data } = dataUrlToBlob(inputImage);
            if (!mimeType || !data) throw new Error("Invalid image format.");
            
            const descriptionPrompt = `Based on the provided image and the user prompt "${mainPrompt || 'a cinematic scene'}", generate 4 distinct, one-sentence storyboard scene descriptions for a short video.`;
            const descriptionResponse = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [{ inlineData: { mimeType, data } }, { text: descriptionPrompt }] },
                config: { responseMimeType: "application/json", responseSchema: { type: Type.OBJECT, properties: { scenes: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ["scenes"] } },
            });
            const result = JSON.parse(descriptionResponse.text);
            const descriptions: string[] = result.scenes;
            if (!descriptions || descriptions.length === 0) throw new Error("Failed to generate storyboard descriptions.");
            setStoryboardDescriptions(descriptions);

            const generatedImages: string[] = [];
            for (const desc of descriptions) {
                const imagePrompt = `${desc}, cinematic shot, ${effect} quality, highly detailed.`;
                const imageResponse = await aiClient.models.generateImages({
                    model: 'imagen-4.0-generate-001',
                    prompt: imagePrompt,
                    config: { numberOfImages: 1, aspectRatio: '16:9', outputMimeType: 'image/png' }
                });
                const imageUrl = `data:image/png;base64,${imageResponse.generatedImages[0].image.imageBytes}`;
                generatedImages.push(imageUrl);
                setStoryboards(prev => [...prev, imageUrl]);
            }
        } catch (err) { setError((err as Error).message); } finally { setIsGeneratingStoryboards(false); }
    };

    const handleGenerateVideoFromStoryboard = async () => {
        if (selectedStoryboard === null || !storyboards[selectedStoryboard]) return;
        setIsGeneratingVideo(true); setVideoStatus(t('videoStatusPreparing')); setError(null); setVideoResult(null);
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not available.");
            const { mimeType, data: imageBytes } = dataUrlToBlob(storyboards[selectedStoryboard]);
            if (!mimeType || !imageBytes) throw new Error("Invalid storyboard image.");
            const videoPrompt = `Animate this scene: "${storyboardDescriptions[selectedStoryboard]}". Theme: "${mainPrompt}". Style: ${effect}. Cinematic ${duration}s clip.`;
            let operation = await aiClient.models.generateVideos({ model: 'veo-3.1-fast-generate-preview', prompt: videoPrompt, image: { imageBytes, mimeType }, config: { numberOfVideos: 1, resolution: '720p', aspectRatio: '16:9' } });
            while (!operation.done) {
                setVideoStatus(t('videoStatusProcessing'));
                await new Promise(resolve => setTimeout(resolve, 10000));
                operation = await aiClient.operations.getVideosOperation({ operation });
            }
            const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
            if (!downloadLink) throw new Error('Video generation failed.');
            setVideoStatus(t('videoStatusComplete'));
            const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
            if (!response.ok) throw new Error(`Failed to download video: ${response.statusText}`);
            const videoBlob = await response.blob();
            setVideoResult(URL.createObjectURL(videoBlob));
        } catch (err) { setError((err as Error).message); setVideoStatus(t('videoStatusFailed')); } finally { setIsGeneratingVideo(false); }
    };
    
    // --- Tab 2: Image to Story Logic ---
    const handleGenerateStories = async () => {
        if (!inputImage) return;
        setIsGeneratingStories(true); setError(null); setStories([]); setSelectedStory(null);
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not available.");
            const { Type } = await import('@google/genai');
            const { mimeType, data } = dataUrlToBlob(inputImage);
            if (!mimeType || !data) throw new Error("Invalid image format.");
            
            const prompt = `Analyze the image and the user prompt "${mainPrompt}". Generate 3 distinct story ideas for a short video. The story length should be ${storyLength}.`;
            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [{ inlineData: { mimeType, data } }, { text: prompt }] },
                config: { responseMimeType: "application/json", responseSchema: { type: Type.OBJECT, properties: { stories: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ["stories"] } },
            });
            const result = JSON.parse(response.text);
            if (!result.stories) throw new Error("Failed to generate stories.");
            setStories(result.stories);
        } catch (err) { setError((err as Error).message); } finally { setIsGeneratingStories(false); }
    };
    
    // --- Render Functions ---
    const renderImageToStoryboard = () => (
        <div className="video-master-grid">
            <div className="video-master-column">
                <h4>{t('inputs')}</h4>
                <div className="form-group">
                    <label className="form-label">{t('uploadImageButton')}</label>
                    <input type="file" ref={fileInputRef} onChange={(e) => handleFileChange(e, 'inputImage')} style={{ display: 'none' }} accept="image/*" />
                    {inputImage ? (
                         <div className="image-preview-container">
                            <img src={inputImage} alt="Input" className="image-preview" />
                            <button className="icon-btn btn-remove-image" onClick={() => setInputImage(null)}><XIcon /></button>
                        </div>
                    ) : (
                        <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()} style={{width: '100%'}}>
                            <UploadIcon /> {t('uploadImageButton')}
                        </button>
                    )}
                </div>
                <div className="form-group">
                    <label className="form-label">{t('mainPromptTitle')}</label>
                    <textarea className="textarea-field" rows={4} placeholder={t('mainPromptPlaceholder')} value={mainPrompt} onChange={e => setMainPrompt(e.target.value)} />
                </div>
                <h4>{t('options')}</h4>
                <div className="form-group">
                    <label className="form-label" htmlFor="duration">{t('durationLabel')}</label>
                    <input id="duration" type="number" className="input-field" value={duration} onChange={e => setDuration(parseInt(e.target.value) || 0)} />
                </div>
                <div className="form-group">
                    <label className="form-label" htmlFor="effect">{t('qualityEnhancementTitle')}</label>
                    <select id="effect" className="select-field" value={effect} onChange={e => setEffect(e.target.value)}>
                        {[ 'Masterpiece', 'Detailed', 'Rendered', 'Cinematic' ].map(opt => <option key={opt} value={opt}>{t(`quality${opt}` as TranslationKey)}</option>)}
                    </select>
                </div>
                <button className="btn btn-primary" onClick={handleGenerateStoryboards} disabled={!inputImage || anyGenerationInProgress}>
                    {isGeneratingStoryboards ? t('generatingButton') : t('generateStoryboardsButton')}
                </button>
            </div>
            <div className="video-master-column">
                 <h4>{t('storyboards')}</h4>
                 <div style={{flexGrow: 1}}>
                    {isGeneratingStoryboards ? <LoadingSpinner /> : storyboards.length > 0 ? (
                        <div className="storyboard-grid">
                            {storyboards.map((src, index) => <img key={index} src={src} alt={`Storyboard ${index + 1}`} className={`storyboard-image ${selectedStoryboard === index ? 'active' : ''}`} onClick={() => setSelectedStoryboard(index)} /> )}
                        </div>
                    ) : ( <div className="placeholder-box">{t('storyboards')}</div> )}
                 </div>
                 <div style={{ marginTop: 'auto', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <p className="form-label" style={{textAlign: 'center'}}>{t('selectStoryboard')}</p>
                    <button className="btn btn-primary" onClick={handleGenerateVideoFromStoryboard} disabled={selectedStoryboard === null || anyGenerationInProgress}>
                        {isGeneratingVideo ? t('generatingVideo') : t('generateVideoButton')}
                    </button>
                 </div>
            </div>
            <div className="video-master-column result-column">
                <h4>{t('videoResult')}</h4>
                <div className="video-result-container">
                    {isGeneratingVideo ? <div style={{textAlign: 'center'}}><LoadingSpinner /><p>{t('videoGenerationStatus', { status: videoStatus })}</p></div>
                    : videoResult ? <video key={videoResult} controls autoPlay loop style={{ width: '100%', borderRadius: '0.5rem' }}><source src={videoResult} type="video/mp4" />{t('videoPlayerError')}</video>
                    : <div className="placeholder-box">{t('videoResult')}</div> }
                </div>
                 {error && <p style={{ color: '#f87171', fontSize: '0.875rem' }}>Error: {error}</p>}
            </div>
        </div>
    );
    
    const renderImageToStory = () => (
        <div className="video-master-grid">
            {/* Left Column */}
            <div className="video-master-column">
                <h4>{t('inputs')}</h4>
                <div className="form-group">
                    <label className="form-label">{t('uploadImageButton')}</label>
                     <input type="file" ref={fileInputRef} onChange={(e) => handleFileChange(e, 'inputImage')} style={{ display: 'none' }} accept="image/*" />
                     {inputImage ? (
                         <div className="image-preview-container"><img src={inputImage} alt="Input" className="image-preview" /><button className="icon-btn btn-remove-image" onClick={() => setInputImage(null)}><XIcon /></button></div>
                    ) : (
                        <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()} style={{width: '100%'}}><UploadIcon /> {t('uploadImageButton')}</button>
                    )}
                </div>
                 <div className="form-group">
                    <label className="form-label">{t('mainPromptTitle')}</label>
                    <textarea className="textarea-field" rows={4} placeholder={t('mainPromptPlaceholder')} value={mainPrompt} onChange={e => setMainPrompt(e.target.value)} />
                </div>
                 <h4>{t('options')}</h4>
                <div className="form-group">
                    <label className="form-label" htmlFor="storyLength">{t('storyLengthLabel')}</label>
                    <select id="storyLength" className="select-field" value={storyLength} onChange={e => setStoryLength(e.target.value as any)}>
                        <option value="Short">{t('lengthShortWeird')}</option>
                        <option value="Medium">{t('lengthMediumWeird')}</option>
                        <option value="Long">{t('lengthLongWeird')}</option>
                    </select>
                </div>
                <button className="btn btn-primary" onClick={handleGenerateStories} disabled={!inputImage || anyGenerationInProgress}>
                    {isGeneratingStories ? t('generatingStories') : t('generate3StoriesButton')}
                </button>
            </div>
            {/* Middle Column */}
            <div className="video-master-column">
                <h4>{t('stories')}</h4>
                <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {isGeneratingStories ? <LoadingSpinner /> : stories.length > 0 ? stories.map((story, index) => (
                        <div key={index} className={`result-item ${selectedStory === index ? 'active' : ''}`} style={{cursor: 'pointer'}} onClick={() => setSelectedStory(index)}>
                            <p className="result-item-description">{story}</p>
                        </div>
                    )) : <div className="placeholder-box">{t('stories')}</div>}
                </div>
                <div style={{ marginTop: 'auto', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <p className="form-label" style={{textAlign: 'center'}}>{t('selectStoryPrompt')}</p>
                    <button className="btn btn-primary" onClick={() => {}} disabled={selectedStory === null || anyGenerationInProgress}>
                        {isGeneratingVideo ? t('generatingVideo') : t('generateVideoButton')}
                    </button>
                </div>
            </div>
            {/* Right Column */}
            <div className="video-master-column result-column">
                <h4>{t('videoResult')}</h4>
                <div className="video-result-container"><div className="placeholder-box">{t('videoResult')}</div></div>
            </div>
        </div>
    );

    const renderFrameToFrame = () => (
         <div className="video-master-grid" style={{gridTemplateColumns: '300px 1fr 1fr'}}>
            <div className="video-master-column">
                <h4>{t('inputs')}</h4>
                <div className="form-group">
                    <label className="form-label">{t('uploadStartFrame')}</label>
                    <input type="file" ref={fileInputRef} onChange={(e) => handleFileChange(e, 'startFrame')} style={{display: 'none'}} accept="image/*" />
                    {startFrame ? <div className="image-preview-container"><img src={startFrame} className="image-preview"/><button className="icon-btn btn-remove-image" onClick={() => setStartFrame(null)}><XIcon /></button></div> 
                                : <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()} style={{width: '100%'}}>{t('uploadStartFrame')}</button>}
                </div>
                <div className="form-group">
                    <label className="form-label">{t('uploadEndFrame')}</label>
                    <input type="file" ref={fileInputRef} onChange={(e) => handleFileChange(e, 'endFrame')} style={{display: 'none'}} accept="image/*" />
                    {endFrame ? <div className="image-preview-container"><img src={endFrame} className="image-preview"/><button className="icon-btn btn-remove-image" onClick={() => setEndFrame(null)}><XIcon /></button></div> 
                              : <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()} style={{width: '100%'}}>{t('uploadEndFrame')}</button>}
                </div>
            </div>
            <div className="video-master-column" style={{gridColumn: 'span 2'}}>
                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem'}}>
                    <div className="video-master-column" style={{padding: 0, gap: '1.5rem'}}>
                        <h4>{t('options')}</h4>
                        <div className="form-group">
                            <label className="form-label">{t('mainPromptTitle')}</label>
                            <textarea className="textarea-field" rows={5} value={mainPrompt} onChange={e => setMainPrompt(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">{t('durationLabel')}</label>
                            <input type="number" className="input-field" value={duration} onChange={e => setDuration(parseInt(e.target.value) || 0)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">{t('qualityEnhancementTitle')}</label>
                            <select className="select-field" value={effect} onChange={e => setEffect(e.target.value)}>
                                {[ 'Masterpiece', 'Detailed', 'Rendered', 'Cinematic' ].map(opt => <option key={opt} value={opt}>{t(`quality${opt}` as TranslationKey)}</option>)}
                            </select>
                        </div>
                    </div>
                    <div className="video-master-column result-column" style={{padding: 0}}>
                        <h4>{t('videoResult')}</h4>
                        <div className="video-result-container"><div className="placeholder-box">{t('videoResult')}</div></div>
                    </div>
                </div>
                <button className="btn btn-primary" style={{marginTop: '1.5rem'}} onClick={() => {}} disabled={!startFrame || !endFrame || anyGenerationInProgress}>
                    {isGeneratingVideo ? t('generatingVideo') : t('generateVideoButton')}
                </button>
            </div>
        </div>
    );
    
    const renderVideoToVideo = () => (
         <div className="video-master-grid">
            <div className="video-master-column">
                <h4>{t('inputs')}</h4>
                <div className="form-group">
                    <label className="form-label">{t('uploadVideo')}</label>
                    <button className="btn btn-secondary" style={{width: '100%'}}>{t('uploadVideo')}</button>
                </div>
                <div className="form-group">
                    <label className="form-label">{t('extendVideoStory')}</label>
                    <textarea className="textarea-field" rows={6} value={extendStoryPrompt} onChange={e => setExtendStoryPrompt(e.target.value)} />
                </div>
                <button className="btn btn-primary">{t('videoAnalysisAndStoryGeneration')}</button>
            </div>
            <div className="video-master-column">
                 <h4>{t('stories')}</h4>
                 <div className="placeholder-box" style={{flexGrow: 1}}>{t('stories')}</div>
                 <button className="btn btn-primary">{t('generateVideoButton')}</button>
            </div>
            <div className="video-master-column result-column">
                <h4>{t('videoResult')}</h4>
                <div className="video-result-container"><div className="placeholder-box">{t('videoResult')}</div></div>
            </div>
         </div>
    );
    
    if (!isOpen) return null;

    return (
        <div className="prompt-generator-modal-backdrop" onClick={onClose}>
            <div className="realistic-cosplay-modal-content" onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('videoMasterTitle')}</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="modal-tabs">
                    <button className={`modal-tab ${activeTab === 'imageToStoryboard' ? 'active' : ''}`} onClick={() => setActiveTab('imageToStoryboard')}>{t('tabImageToVideo')}</button>
                    <button className={`modal-tab ${activeTab === 'imageToStory' ? 'active' : ''}`} onClick={() => setActiveTab('imageToStory')}>{t('tabImageToStory')}</button>
                    <button className={`modal-tab ${activeTab === 'frameToFrame' ? 'active' : ''}`} onClick={() => setActiveTab('frameToFrame')}>{t('tabFrameToFrame')}</button>
                    <button className={`modal-tab ${activeTab === 'videoToVideo' ? 'active' : ''}`} onClick={() => setActiveTab('videoToVideo')}>{t('tabVideoToVideo')}</button>
                </div>
                <div className="prompt-generator-modal-body" style={{ flexGrow: 1, overflow: 'hidden', padding: '1.5rem' }}>
                    {activeTab === 'imageToStoryboard' && renderImageToStoryboard()}
                    {activeTab === 'imageToStory' && renderImageToStory()}
                    {activeTab === 'frameToFrame' && renderFrameToFrame()}
                    {activeTab === 'videoToVideo' && renderVideoToVideo()}
                </div>
            </div>
        </div>
    );
};

const SimilarityPromptGeneratorModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  getAiClient: () => Promise<GoogleGenAI | null>;
  referenceImage: string;
  similarityCount: number;
  onApplyImage: (imageUrl: string) => void;
}> = ({ isOpen, onClose, getAiClient, referenceImage, similarityCount, onApplyImage }) => {
    const { t } = useLanguage();
    
    const [isLoadingPrompts, setIsLoadingPrompts] = useState(true);
    const [prompts, setPrompts] = useState<{ id: number; text: string; customInput: string; generatedImage: string | null; isGenerating: boolean; }[]>([]);
    const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        
        const generateInitialPrompts = async () => {
            setIsLoadingPrompts(true);
            setError(null);
            setPrompts([]);

            try {
                const aiClient = await getAiClient();
                if (!aiClient) throw new Error("AI client not available.");
                const { Type } = await import('@google/genai');

                const { mimeType, data } = dataUrlToBlob(referenceImage);
                if (!mimeType || !data) throw new Error("Invalid reference image.");
                
                const promptGenRequest = `Analyze the provided image. Generate ${similarityCount} distinct, creative prompts for generating similar but unique images. Focus on different aspects like mood, character details, background, or artistic style. Return a JSON object with a "prompts" key containing an array of strings.`;

                const response = await aiClient.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: { parts: [{ inlineData: { mimeType, data } }, { text: promptGenRequest }] },
                    config: {
                        responseMimeType: "application/json",
                        responseSchema: {
                            type: Type.OBJECT,
                            properties: {
                                prompts: { type: Type.ARRAY, items: { type: Type.STRING } }
                            },
                            required: ['prompts']
                        }
                    }
                });

                const result = JSON.parse(response.text);
                if (!result.prompts || result.prompts.length === 0) {
                    throw new Error("AI did not generate any prompts.");
                }

                setPrompts(result.prompts.map((p, i) => ({
                    id: i,
                    text: p,
                    customInput: '',
                    generatedImage: null,
                    isGenerating: false,
                })));

            } catch (err) {
                setError((err as Error).message || "Failed to generate prompts.");
            } finally {
                setIsLoadingPrompts(false);
            }
        };

        generateInitialPrompts();

    }, [isOpen, referenceImage, similarityCount, getAiClient]);
    
    const handleGenerateImage = async (promptId: number) => {
        const promptIndex = prompts.findIndex(p => p.id === promptId);
        if (promptIndex === -1) return;
        
        setPrompts(prev => prev.map(p => p.id === promptId ? { ...p, isGenerating: true } : p));
        setError(null);

        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI client not available.");

            const currentPrompt = prompts[promptIndex];
            const combinedPromptText = `${currentPrompt.text}, ${currentPrompt.customInput}`.trim();
            
            const response = await aiClient.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt: combinedPromptText,
                config: {
                    numberOfImages: 1,
                    aspectRatio: aspectRatio,
                    outputMimeType: 'image/png'
                }
            });

            const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
            const imageUrl = `data:image/png;base64,${base64ImageBytes}`;
            
            setPrompts(prev => prev.map(p => p.id === promptId ? { ...p, generatedImage: imageUrl, isGenerating: false } : p));
            
        } catch(err) {
            const message = (err as Error).message || "Failed to generate image.";
            setError(message);
            console.error(err);
            setPrompts(prev => prev.map(p => p.id === promptId ? { ...p, isGenerating: false } : p));
        }
    };
    
    if (!isOpen) return null;
    
    return (
      <div className="prompt-generator-modal-backdrop" onClick={onClose} style={{ zIndex: 1150 }}>
        <div className="prompt-generator-modal-content" style={{ maxWidth: '1200px', height: '90vh' }} onClick={e => e.stopPropagation()}>
          <header className="prompt-generator-modal-header">
            <h3>Similarity Prompt Generator</h3>
            <div style={{display: 'flex', alignItems: 'center', gap: '1rem'}}>
               <AspectRatioButtons value={aspectRatio} onChange={setAspectRatio} disabled={prompts.some(p => p.isGenerating)} />
               <button className="icon-btn" onClick={onClose}><XIcon /></button>
            </div>
          </header>
          <div className="prompt-generator-modal-body">
            {isLoadingPrompts ? (
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%'}}>
                    <LoadingSpinner />
                </div>
            ) : error ? (
                <div style={{ color: '#f87171', textAlign: 'center' }}><strong>Error:</strong> {error}</div>
            ) : (
                <div className="dream-story-grid" style={{gridTemplateColumns: '1fr 1fr', gap: '1.5rem'}}>
                    {prompts.map(prompt => (
                        <div key={prompt.id} className="dream-story-card">
                            <p className="result-item-description">{prompt.text}</p>
                            <textarea
                                className="textarea-field"
                                rows={2}
                                placeholder="Add custom details..."
                                value={prompt.customInput}
                                onChange={e => setPrompts(prev => prev.map(p => p.id === prompt.id ? { ...p, customInput: e.target.value } : p))}
                            />
                            <div className="dream-story-media">
                                {prompt.isGenerating ? <LoadingSpinner /> : prompt.generatedImage ? <img src={prompt.generatedImage} alt={`Generated for prompt ${prompt.id}`} /> : 'Image will appear here'}
                            </div>
                            <div className="dream-story-actions">
                                <button
                                    className="btn btn-primary"
                                    onClick={() => handleGenerateImage(prompt.id)}
                                    disabled={prompt.isGenerating}
                                >
                                    {prompt.isGenerating ? t('generatingButton') : t('generateImageButton')}
                                </button>
                                {prompt.generatedImage && (
                                     <button
                                        className="btn btn-secondary"
                                        onClick={() => onApplyImage(prompt.generatedImage)}
                                    >
                                        Use this Image
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
          </div>
        </div>
      </div>
    );
};


export const ReferenceMasterModal = ({ isOpen, onClose, getAiClient, onGenerationComplete }) => {
    const { t } = useLanguage();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const arButtonRef = useRef(null);

    // State
    const [referenceImage, setReferenceImage] = useState<string | null>(null);
    const [lockMode, setLockMode] = useState<'character' | 'scene' | 'random'>('random');
    const [similarityCount, setSimilarityCount] = useState(3);
    const [timeValue, setTimeValue] = useState(12); // 0-23 for hours
    const [weather, setWeather] = useState('');
    const [customWeather, setCustomWeather] = useState('');
    const [extraElements, setExtraElements] = useState('');
    const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
    const [isArPopoverOpen, setIsArPopoverOpen] = useState(false);

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSimilarityModalOpen, setIsSimilarityModalOpen] = useState(false);

    // Close popover on outside click
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (arButtonRef.current && !arButtonRef.current.contains(event.target)) {
                setIsArPopoverOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [arButtonRef]);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setReferenceImage(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };
    
    const formatTime = (hour: number) => {
        const h = Math.floor(hour).toString().padStart(2, '0');
        return `${h}:00`;
    };

    const handleGenerate = async () => {
        if (!referenceImage) {
            setError('Please upload a reference image.');
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not available.");

            let prompt = `**AI TASK: Reference Image Atmosphere Modification**
You are a master digital artist. Your task is to take the provided reference image and alter its atmosphere, time of day, and weather based on specific instructions.
`;
            switch(lockMode) {
                case 'character':
                    prompt += `\n**Lock Mode:** Character. You MUST preserve the original subject(s) and character's appearance, clothing, and pose as faithfully as possible. You have creative freedom to alter the background and environment.\n`;
                    break;
                case 'scene':
                    prompt += `\n**Lock Mode:** Scene. You MUST preserve the original background and environment. You have creative freedom to alter the character's clothing, appearance, and pose.\n`;
                    break;
                case 'random':
                     prompt += `\n**Lock Mode:** Random. You have creative freedom to re-imagine both the character and the scene, using the original image as a loose inspiration for composition.\n`;
                     break;
            }
            prompt += `\n**Instructions:**\n`;
            prompt += `- **Time of Day:** Re-light the entire scene to match ${formatTime(timeValue)}. Ensure all shadows, highlights, and ambient light are consistent with this time.\n`;

            const finalWeather = customWeather.trim() || weather;
            if (finalWeather) {
                prompt += `- **Weather:** Introduce these weather effects into the scene: "${finalWeather}".\n`;
            }
            if (extraElements.trim()) {
                prompt += `- **Extra Elements:** Add the following elements seamlessly into the scene: "${extraElements.trim()}".\n`;
            }
            
            const { mimeType, data } = dataUrlToBlob(referenceImage);
            if (!mimeType || !data) throw new Error("Invalid reference image format.");
            
            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: [{ inlineData: { mimeType, data } }, { text: prompt }] },
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
            });

            const imageResponsePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
            if (imageResponsePart?.inlineData) {
                const imageUrl = `data:${imageResponsePart.inlineData.mimeType};base64,${imageResponsePart.inlineData.data}`;
                onGenerationComplete(imageUrl);
            } else {
                throw new Error(response.text || "AI failed to return an image.");
            }

        } catch (err) {
            setError((err as Error).message || "Failed to generate image.");
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleApplySimilarityImage = (imageUrl: string) => {
        setIsSimilarityModalOpen(false);
        onGenerationComplete(imageUrl);
    };

    const weatherOptions: {value: string, labelKey: TranslationKey}[] = [
        { value: 'Sunny', labelKey: 'weatherSunny' },
        { value: 'Cloudy', labelKey: 'weatherCloudy' },
        { value: 'Rainy', labelKey: 'weatherRainy' },
        { value: 'Snowy', labelKey: 'weatherSnowy' },
        { value: 'Stormy', labelKey: 'weatherStormy' },
        { value: 'Foggy', labelKey: 'weatherFoggy' },
    ];

    if (!isOpen) return null;

    return (
        <>
            <div className="prompt-generator-modal-backdrop" onClick={onClose}>
                <div className="prompt-generator-modal-content" style={{ maxWidth: '550px' }} onClick={e => e.stopPropagation()}>
                    <header className="prompt-generator-modal-header">
                        <h3>{t('referenceMasterTitle')}</h3>
                        <button className="icon-btn" onClick={onClose} aria-label={t('closeButton')}><XIcon /></button>
                    </header>

                    <div className="prompt-generator-modal-body">
                        <input type="file" ref={fileInputRef} onChange={handleFileChange} style={{display: 'none'}} accept="image/*" />
                        <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()} style={{width: '100%', padding: '1rem', marginBottom: '1rem'}}>
                            <UploadIcon /> {t('uploadImageButton')}
                        </button>

                        <div className="form-group">
                            <label className="form-label">Lock Mode</label>
                            <div className="toggle-switch">
                                <button className={lockMode === 'character' ? 'active' : ''} onClick={() => setLockMode('character')}><UsersIcon/> Lock Character</button>
                                <button className={lockMode === 'scene' ? 'active' : ''} onClick={() => setLockMode('scene')}><MountainIcon/> Lock Scene</button>
                                <button className={lockMode === 'random' ? 'active' : ''} onClick={() => setLockMode('random')}><SparklesIcon/> Random</button>
                            </div>
                        </div>
                        
                        <div className="form-group">
                            <label className="form-label">Similarity Prompt Generator</label>
                            <div style={{display: 'grid', gridTemplateColumns: '80px 1fr', gap: '0.75rem'}}>
                                <input type="number" className="input-field" value={similarityCount} onChange={e => setSimilarityCount(parseInt(e.target.value, 10) || 1)}/>
                                <button className="btn btn-secondary" onClick={() => setIsSimilarityModalOpen(true)} disabled={!referenceImage}>Generate & Select</button>
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="form-label">{t('timeOfDay')}</label>
                            <div className="input-field" style={{marginBottom: '0.75rem', textAlign: 'center'}}>{formatTime(timeValue)}</div>
                            <input type="range" min="0" max="23" step="1" value={timeValue} onChange={e => setTimeValue(parseInt(e.target.value))}/>
                        </div>

                        <div className="form-group">
                            <label className="form-label">{t('selectWeather')}</label>
                            <select className="select-field" value={weather} onChange={e => setWeather(e.target.value)}>
                                <option value="">{t('option_none')}</option>
                                {weatherOptions.map(opt => <option key={opt.value} value={opt.value}>{t(opt.labelKey)}</option>)}
                            </select>
                        </div>

                        <div className="form-group">
                            <label className="form-label">{t('customWeather')}</label>
                            <input type="text" className="input-field" value={customWeather} onChange={e => setCustomWeather(e.target.value)}/>
                        </div>

                        <div className="form-group">
                            <label className="form-label">{t('extraElements')}</label>
                            <textarea className="textarea-field" placeholder={t('addExtraElements')} value={extraElements} onChange={e => setExtraElements(e.target.value)} rows={2}/>
                        </div>

                        {error && <p style={{ color: '#f87171', textAlign: 'center' }}>{error}</p>}
                    </div>

                    <footer className="prompt-generator-modal-footer">
                        <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                        <div className="aspect-ratio-popover-container" ref={arButtonRef}>
                            <button className="icon-btn" style={{border: '1px solid var(--border-color)', borderRadius: '0.5rem', padding: '0.6rem'}} onClick={() => setIsArPopoverOpen(p => !p)}>
                                <AspectRatioIcon />
                            </button>
                            {isArPopoverOpen && (
                                <div className="aspect-ratio-popover">
                                    <div className="aspect-ratio-popover-header">Aspect Ratio</div>
                                    <div className="aspect-ratio-popover-grid" style={{gridTemplateColumns: '1fr 1fr 1fr'}}>
                                        {(['1:1', '16:9', '9:16', '4:3', '3:4'] as AspectRatio[]).map(r => (
                                            <button key={r} className={`aspect-ratio-popover-btn ${aspectRatio === r ? 'active' : ''}`} onClick={() => { setAspectRatio(r); setIsArPopoverOpen(false); }}>{r}</button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        <button className="btn btn-primary" onClick={handleGenerate} disabled={isLoading || !referenceImage}>
                            {isLoading ? t('generatingButton') : t('generateButton')}
                        </button>
                    </footer>
                </div>
            </div>
            {isSimilarityModalOpen && referenceImage && (
                <SimilarityPromptGeneratorModal
                    isOpen={isSimilarityModalOpen}
                    onClose={() => setIsSimilarityModalOpen(false)}
                    getAiClient={getAiClient}
                    referenceImage={referenceImage}
                    similarityCount={similarityCount}
                    onApplyImage={handleApplySimilarityImage}
                />
            )}
        </>
    );
};

const FrameViewerModal: React.FC<{
    frames: string[];
    startIndex: number;
    onClose: () => void;
    onUseForInspiration: (imageUrl: string) => void;
    getAiClient: () => Promise<GoogleGenAI | null>;
}> = ({ frames, startIndex, onClose, onUseForInspiration, getAiClient }) => {
    const { t } = useLanguage();
    const [currentIndex, setCurrentIndex] = useState(startIndex);
    const [enhancedImage, setEnhancedImage] = useState<string | null>(null);
    const [isEnhancing, setIsEnhancing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setEnhancedImage(null);
        setError(null);
    }, [currentIndex]);

    const currentOriginalFrame = frames[currentIndex];
    const imageToShow = enhancedImage || currentOriginalFrame;

    const handlePrevious = () => {
        setCurrentIndex((prev) => (prev > 0 ? prev - 1 : frames.length - 1));
    };

    const handleNext = () => {
        setCurrentIndex((prev) => (prev < frames.length - 1 ? prev + 1 : 0));
    };

    const handleDownload = () => {
        if (!enhancedImage) return;
        const link = document.createElement('a');
        link.href = enhancedImage;
        link.download = `enhanced_frame_${currentIndex}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleEnhance = async () => {
        setIsEnhancing(true);
        setError(null);
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not available.");

            const { mimeType, data } = dataUrlToBlob(currentOriginalFrame);
            if (!mimeType || !data) throw new Error("Invalid frame image format.");

            const imagePart = { inlineData: { mimeType, data } };
            const textPrompt = `**// AI TASK: COMMAND-LINE IMAGE RESTORATION**

**// EXECUTION PROTOCOL:** \`upscale_and_restore.exe\`

**// INPUT PARAMETERS:**
- **\`--source_image\`: [Attached Image]**
- **\`--output_resolution\`: "4K_UHD"** (Target 3840px on longest side)
- **\`--restoration_engine\`: "HyperRealistic_v4.2"**
- **\`--engine_mode\`: "Photographic_Reconstruction"**

**// ENGINE CONFIGURATION:**
- **\`texture_synthesis_level\`: "Maximum"**
    - \`micro_detail_generation\`: **true** (Critical)
    - \`detail_priority_targets\`: ["fabric_weave", "leather_grain", "hosiery_pattern", "skin_pores", "hair_strands", "eyelash_definition"]
    - \`deblur_algorithm\`: "AI_Powered_Deconvolution"
    - \`artifact_removal\`: **true** (Remove all JPEG/compression artifacts)

- **\`post_processing_filters\`: ["Adaptive_Sharpening", "Filmic_Clarity_Boost"]**

**// STRICT RULES (NON-NEGOTIABLE):**
- **\`--preserve_content\`: true** (Subject identity, pose, composition, and all objects MUST remain identical to the source.)
- **\`--artistic_style_override\`: "none"** (Output MUST be a pure photograph. No painting, drawing, or stylization.)
- **\`--failure_condition\`: "Image is soft, blurry, painterly, or lacks fine-grained texture when zoomed in."** (This is a technical task. Artistic interpretation is a failure.)

**// ACTION:**
Execute the restoration. The final output MUST be only the high-resolution, restored image.`;
            
            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: [imagePart, { text: textPrompt }] },
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
            });
            
            const imageResponsePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
            if (imageResponsePart?.inlineData) {
                const imageUrl = `data:${imageResponsePart.inlineData.mimeType};base64,${imageResponsePart.inlineData.data}`;
                setEnhancedImage(imageUrl);
            } else {
                throw new Error(response.text || "AI failed to return an image.");
            }
        } catch (err) {
            console.error("Error enhancing frame:", err);
            setError((err as Error).message || "An unknown error occurred.");
        } finally {
            setIsEnhancing(false);
        }
    };

    return (
        <div className="image-modal-backdrop" style={{zIndex: 1150}} onClick={onClose}>
            <div className="image-modal-content" style={{width: '90vw', height: '90vh', maxWidth: '1400px', display: 'flex', flexDirection: 'column', padding: '0'}} onClick={e => e.stopPropagation()}>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden', padding: '2rem'}}>
                    <img src={imageToShow} alt={`Frame ${currentIndex + 1}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '0.5rem' }} />
                    {isEnhancing && <div className="editor-loading-overlay"><LoadingSpinner /></div>}
                </div>

                {frames.length > 1 && (
                    <>
                        <button className="icon-btn" onClick={handlePrevious} style={{ position: 'absolute', top: '50%', left: '1rem', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.5)', color: 'white', borderRadius: '50%', padding: '0.75rem' }}><ArrowLeftIcon /></button>
                        <button className="icon-btn" onClick={handleNext} style={{ position: 'absolute', top: '50%', right: '1rem', transform: 'translateY(-50%)', background: 'rgba(0,0,0,0.5)', color: 'white', borderRadius: '50%', padding: '0.75rem' }}><ArrowRightIcon /></button>
                    </>
                )}
                <button className="icon-btn" onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'rgba(0,0,0,0.5)', color: 'white', borderRadius: '50%', padding: '0.5rem' }}><XIcon /></button>
                <div className="image-modal-actions" style={{ padding: '1rem', borderTop: '1px solid var(--border-color)', background: 'var(--panel-bg-color)' }}>
                    <div style={{display: 'flex', gap: '1rem', alignItems: 'center'}}>
                        <button className="btn btn-secondary" onClick={() => onUseForInspiration(imageToShow)}>
                            <SparklesIcon /> {t('promptFromImageButton')}
                        </button>
                         <span style={{color: 'var(--text-secondary)'}}>{`Frame ${currentIndex + 1} / ${frames.length}`}</span>
                         {error && <span style={{color: '#f87171'}}>{error}</span>}
                    </div>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        <button className="btn btn-primary" onClick={handleEnhance} disabled={isEnhancing || !!enhancedImage}>
                            {isEnhancing ? t('enhancing') : t('enhanceAndDownload')}
                        </button>
                        <button className="btn btn-secondary" onClick={handleDownload} disabled={!enhancedImage}>
                            <DownloadIcon /> {t('downloadButton')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const FrameDistillationModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  getAiClient: () => Promise<GoogleGenAI | null>;
  onUseFrameForInspiration: (imageUrl: string) => void;
}> = ({ isOpen, onClose, getAiClient, onUseFrameForInspiration }) => {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaInfo, setMediaInfo] = useState<{ duration: number; fps: number; totalFrames: number; type: 'video' | 'gif' | 'image' } | null>(null);
  const [extractionMode, setExtractionMode] = useState<'keyframe' | 'full'>('keyframe');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedFrames, setExtractedFrames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [viewerState, setViewerState] = useState<{ open: boolean; index: number | null }>({ open: false, index: null });

  const resetState = useCallback(() => {
    if (mediaUrl) {
        URL.revokeObjectURL(mediaUrl);
    }
    setMediaFile(null);
    setMediaUrl(null);
    setMediaInfo(null);
    setIsExtracting(false);
    setExtractedFrames([]);
    setError(null);
    if(fileInputRef.current) fileInputRef.current.value = "";
  }, [mediaUrl]);
  
  useEffect(() => {
    if (!isOpen) {
        resetState();
    }
  }, [isOpen, resetState]);


  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      resetState();
      setMediaFile(file);
      const url = URL.createObjectURL(file);
      setMediaUrl(url);

      if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        video.src = url;
        video.onloadedmetadata = () => {
          video.onseeked = () => {
            setMediaInfo({
              duration: video.duration,
              fps: 30, // Fallback/Estimate
              totalFrames: Math.round(video.duration * 30),
              type: 'video',
            });
          };
          video.currentTime = 0.1; // Seek to ensure duration is available
        };
      } else if (file.type === 'image/gif') {
        const reader = new FileReader();
        reader.onload = (e) => {
          const arrayBuffer = e.target?.result as ArrayBuffer;
          if (arrayBuffer) {
            try {
                const gif = parseGIF(arrayBuffer);
                const frames = decompressFrames(gif, false);
                const totalDuration = frames.reduce((acc, frame) => acc + frame.delay, 0);
                const durationSeconds = totalDuration / 1000;
                setMediaInfo({
                  duration: durationSeconds,
                  fps: durationSeconds > 0 ? frames.length / durationSeconds : 0,
                  totalFrames: frames.length,
                  type: 'gif',
                });
            } catch (e) {
                setError("Could not parse GIF file.");
                console.error(e);
            }
          }
        };
        reader.readAsArrayBuffer(file);
      } else if (file.type.startsWith('image/')) {
        setMediaInfo({ duration: 0, fps: 0, totalFrames: 1, type: 'image' });
        setExtractedFrames([url]);
      }
    }
  };

  const extractFramesFromVideo = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const frames: string[] = [];
    const fps = (mediaInfo?.fps || 30);
    const numFramesToExtract = extractionMode === 'keyframe' ? Math.min(20, Math.floor(video.duration * 2)) : Math.floor(video.duration * fps);
    const interval = video.duration / (numFramesToExtract || 1);
    
    for (let i = 0; i < numFramesToExtract; i++) {
        video.currentTime = i * interval;
        await new Promise(resolve => { video.onseeked = resolve; });
        
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        frames.push(canvas.toDataURL('image/jpeg', 0.8));
    }
    setExtractedFrames(frames);
  };
  
  const extractFramesFromGif = () => {
    if (!mediaFile) return Promise.reject("No media file");
    return new Promise<void>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const arrayBuffer = e.target?.result as ArrayBuffer;
                if (!arrayBuffer) return reject("Could not read file");

                const gif = parseGIF(arrayBuffer);
                const framesInfo = decompressFrames(gif, true);
                
                const tempCanvas = document.createElement('canvas');
                const tempCtx = tempCanvas.getContext('2d');
                if (!tempCtx) return reject("No canvas context");

                const frameDataUrls: string[] = [];
                for (const frame of framesInfo) {
                    tempCanvas.width = frame.dims.width;
                    tempCanvas.height = frame.dims.height;
                    const imageData = tempCtx.createImageData(frame.dims.width, frame.dims.height);
                    imageData.data.set(frame.patch);
                    tempCtx.putImageData(imageData, 0, 0);
                    frameDataUrls.push(tempCanvas.toDataURL('image/png'));
                }
                setExtractedFrames(frameDataUrls);
                resolve();
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = () => reject("File reader error");
        reader.readAsArrayBuffer(mediaFile);
    });
  };

  const handleStartExtraction = async () => {
    if (!mediaFile) return;
    setIsExtracting(true);
    setExtractedFrames([]);
    setError(null);

    try {
        if (mediaInfo?.type === 'video') {
            await extractFramesFromVideo();
        } else if (mediaInfo?.type === 'gif') {
            await extractFramesFromGif();
        }
    } catch (e) {
        setError("Failed to extract frames.");
        console.error(e);
    } finally {
        setIsExtracting(false);
    }
  };
  
  const openViewer = (index: number) => {
    setViewerState({ open: true, index });
  };
  
  const handleUseFrameAndClose = (imageUrl: string) => {
    onUseFrameForInspiration(imageUrl);
    setViewerState({ open: false, index: null });
  };

  if (!isOpen) return null;

  return (
    <>
        <div className="prompt-generator-modal-backdrop" onClick={onClose}>
            <style>{`
            .media-info-grid {
                display: grid;
                grid-template-columns: auto 1fr;
                gap: 0.25rem 1rem;
                font-size: 0.875rem;
            }
            .radio-button-group {
                display: flex;
                flex-direction: column;
                gap: 0.75rem;
            }
            .radio-button-group label {
                display: flex;
                align-items: center;
                gap: 0.5rem;
                cursor: pointer;
            }
            .frames-grid-container {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
                gap: 1rem;
                padding: 1rem;
                overflow-y: auto;
                height: 100%;
            }
            .frame-item {
                position: relative;
                aspect-ratio: 16 / 9;
                border-radius: 0.5rem;
                overflow: hidden;
                background-color: var(--input-bg-color);
                cursor: pointer;
                border: 2px solid transparent;
            }
            .frame-item:hover {
                border-color: var(--accent-secondary);
            }
            .frame-item img {
                width: 100%;
                height: 100%;
                object-fit: contain;
            }
            .frame-item .frame-overlay {
                position: absolute;
                inset: 0;
                background-color: rgba(0,0,0,0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: 0;
                transition: opacity 0.2s ease-in-out;
                color: white;
            }
            .frame-item:hover .frame-overlay {
                opacity: 1;
            }
            `}</style>
            <div className="realistic-cosplay-modal-content" style={{maxWidth: '1200px', height: '80vh', display: 'flex', flexDirection: 'column'}} onClick={e => e.stopPropagation()}>
                <header className="prompt-generator-modal-header">
                    <h3>{t('frameDistillationTitle')}</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="rcm-body" style={{flex: '1 1 auto', minHeight: 0}}>
                    <aside className="rcm-sidebar" style={{flex: '0 0 320px'}}>
                        <SidebarSection title={t('uploadMedia')}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <input type="file" ref={fileInputRef} onChange={handleFileChange} style={{display: 'none'}} accept="video/mp4,video/webm,image/gif,image/webp,image/jpeg,image/png" />
                                <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()} style={{width: '100%'}}>
                                    <UploadIcon /> {t('uploadMedia')}
                                </button>
                                <p className="form-hint">{t('uploadMediaHint')}</p>
                            </div>
                        </SidebarSection>
                        
                        {mediaInfo && (
                            <>
                                <SidebarSection title={t('mediaAnalysis')}>
                                    <div className="media-info-grid">
                                        <span>{t('duration')}:</span><span>{mediaInfo.duration.toFixed(2)}s</span>
                                        <span>{t('fps')}:</span><span>{mediaInfo.fps.toFixed(1)}</span>
                                        <span>{t('totalFrames')}:</span><span>{mediaInfo.totalFrames}</span>
                                    </div>
                                </SidebarSection>
                                <SidebarSection title={t('extractionMode')}>
                                    <div className="radio-button-group">
                                        <label>
                                            <input type="radio" value="keyframe" checked={extractionMode === 'keyframe'} onChange={e => setExtractionMode(e.target.value as 'keyframe'|'full')} />
                                            <span>{t('keyframeDistillation')}</span>
                                        </label>
                                        <p className="form-hint" style={{paddingLeft: '1.5rem'}}>{t('keyframeDistillationDesc')}</p>
                                        <label>
                                            <input type="radio" value="full" checked={extractionMode === 'full'} onChange={e => setExtractionMode(e.target.value as 'keyframe'|'full')} />
                                            <span>{t('fullSequenceExtraction')}</span>
                                        </label>
                                        <p className="form-hint" style={{paddingLeft: '1.5rem'}}>{t('fullSequenceExtractionDesc')}</p>
                                    </div>
                                </SidebarSection>
                            </>
                        )}
                    </aside>
                    <main className="rcm-main" style={{display: 'flex', flexDirection: 'column'}}>
                        <div className="rcm-result-panel" style={{height: '100%', width: '100%', display: 'block', padding: '0'}}>
                            {isExtracting ? (
                                <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', height: '100%'}}>
                                    <LoadingSpinner />
                                    <p>{t('extractingFrames')}</p>
                                </div>
                            ) : extractedFrames.length > 0 ? (
                                <div className="frames-grid-container">
                                    {extractedFrames.map((frame, index) => (
                                        <div key={index} className="frame-item" onClick={() => openViewer(index)}>
                                            <img src={frame} alt={`Frame ${index + 1}`} />
                                            <div className="frame-overlay"><ImageIcon/></div>
                                        </div>
                                    ))}
                                </div>
                            ) : mediaUrl ? (
                                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%'}}>
                                    {mediaInfo?.type === 'video' ? <video ref={videoRef} src={mediaUrl} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}} controls /> :
                                    <img src={mediaUrl} style={{maxWidth: '100%', maxHeight: '100%', objectFit: 'contain'}} alt="media preview"/>}
                                </div>
                            ) : (
                                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%'}}>
                                    <p className="placeholder-text">{t('uploadMedia')} to begin.</p>
                                </div>
                            )}
                            <canvas ref={canvasRef} style={{ display: 'none' }}></canvas>
                        </div>
                    </main>
                </div>
                <footer className="prompt-generator-modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                    <button className="btn btn-primary" onClick={handleStartExtraction} disabled={!mediaFile || isExtracting || mediaInfo?.type === 'image'}>
                        {isExtracting ? t('extractingFrames') : t('startExtraction')}
                    </button>
                </footer>
            </div>
        </div>
        {viewerState.open && viewerState.index !== null && (
            <FrameViewerModal
                frames={extractedFrames}
                startIndex={viewerState.index}
                onClose={() => setViewerState({ open: false, index: null })}
                onUseForInspiration={handleUseFrameAndClose}
                getAiClient={getAiClient}
            />
        )}
    </>
  );
};