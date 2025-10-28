import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { XIcon, ArrowLeftIcon, UploadIcon, MagicWandIcon, LockIcon, TrashIcon, SparklesIcon, ShirtIcon, MountainIcon, Wand2Icon, ClockIcon, UsersIcon, PlusIcon } from './IconComponents';
import LoadingSpinner from './LoadingSpinner';
import { GoogleGenAI, Modality } from '@google/genai';
import { TranslationKey } from '../data/translations';

// --- DATA ---
const hairstyleStyleOptions: TranslationKey[] = ['hairstyleStyle_ShortBob', 'hairstyleStyle_LongWavy', 'hairstyleStyle_Ponytail', 'hairstyleStyle_BuzzCut', 'hairstyleStyle_Afro', 'hairstyleStyle_MessyBun', 'hairstyleStyle_PixieCut', 'hairstyleStyle_Braids', 'hairstyleStyle_Dreadlocks', 'hairstyleStyle_Mohawk', 'hairstyleStyle_SlickedBack', 'hairstyleStyle_CurtainBangs', 'hairstyleStyle_TopKnot', 'hairstyleStyle_Shag', 'hairstyleStyle_Mullet', 'hairstyleStyle_BowlCut', 'hairstyleStyle_Asymmetrical', 'hairstyleStyle_Undercut', 'hairstyleStyle_Cornrows', 'hairstyleStyle_FrenchBraid'];
const hairstyleColorOptions: TranslationKey[] = ['hairstyleColor_Blonde', 'hairstyleColor_Brunette', 'hairstyleColor_Black', 'hairstyleColor_Red', 'hairstyleColor_Silver', 'hairstyleColor_Pink', 'hairstyleColor_Blue', 'hairstyleColor_Auburn', 'hairstyleColor_Platinum', 'hairstyleColor_Lavender', 'hairstyleColor_Teal', 'hairstyleColor_Green', 'hairstyleColor_Orange', 'hairstyleColor_Purple', 'hairstyleColor_Ombre', 'hairstyleColor_Balayage', 'hairstyleColor_Highlights', 'hairstyleColor_Pastel', 'hairstyleColor_Neon', 'hairstyleColor_Crimson'];
const bodyShapeOptions: TranslationKey[] = ['bodyShapeSlim', 'bodyShapeAthletic', 'bodyShapeAverage', 'bodyShapeHeavy', 'bodyShapeObese', 'bodyShapePear', 'bodyShapeHourglass', 'bodyShapeApple', 'bodyShapeInvertedTriangle', 'bodyShapeRectangle', 'bodyShapeEctomorph', 'bodyShapeMesomorph', 'bodyShapeEndomorph', 'bodyShapeMuscular', 'bodyShapeDefined', 'bodyShapeToned', 'bodyShapeCurvy', 'bodyShapePetite', 'bodyShapeTall', 'bodyShapeStocky'];
const beardStyleOptions: TranslationKey[] = ['beard_CleanShaven', 'beard_Stubble', 'beard_Goatee', 'beard_FullBeard', 'beard_MuttonChops', 'beard_VanDyke', 'beard_Anchor', 'beard_Balbo', 'beard_CircleBeard', 'beard_Ducktail', 'beard_FrenchFork', 'beard_Garibaldi', 'beard_Imperial', 'beard_SoulPatch', 'beard_ChinStrap', 'beard_FriendlyMuttonChops', 'beard_HandlebarMustache', 'beard_HorseshoeMustache', 'beard_PencilMustache', 'beard_ChevronMustache'];
const skinColorOptions: TranslationKey[] = ['skinColor_Pale', 'skinColor_Fair', 'skinColor_Tanned', 'skinColor_Olive', 'skinColor_Brown', 'skinColor_Black', 'skinColor_Alabaster', 'skinColor_Porcelain', 'skinColor_Ivory', 'skinColor_Beige', 'skinColor_Honey', 'skinColor_Golden', 'skinColor_Bronze', 'skinColor_Copper', 'skinColor_Sienna', 'skinColor_Umber', 'skinColor_Ebony', 'skinColor_Mahogany', 'skinColor_Espresso', 'skinColor_Unnatural'];
const skinEffectOptions: TranslationKey[] = ['skinEffect_Normal', 'skinEffect_Oily', 'skinEffect_Sweaty', 'skinEffect_Glossy', 'skinEffect_Freckled', 'skinEffect_Wet', 'skinEffect_Scars', 'skinEffect_Tattoos', 'skinEffect_Wrinkled', 'skinEffect_Glittery', 'skinEffect_BodyPaint', 'skinEffect_Luminous', 'skinEffect_Transparent', 'skinEffect_Metallic', 'skinEffect_Cracked', 'skinEffect_Furry', 'skinEffect_Scaly', 'skinEffect_Muddy', 'skinEffect_Dusty', 'skinEffect_Sunburned'];
const poseOptions: TranslationKey[] = ['pose_Standing', 'pose_Sitting', 'pose_LyingDown', 'pose_Leaning', 'pose_DynamicAction', 'pose_Contrapposto', 'pose_Reclining', 'pose_Crouching', 'pose_ArmsCrossed', 'pose_HandsOnHips', 'pose_Heroic', 'pose_Seductive', 'pose_Thoughtful', 'pose_Defensive', 'pose_FetalPosition', 'pose_Lounging', 'pose_Kneeling', 'pose_Meditating', 'pose_Floating', 'pose_BackToCamera'];
const actionOptions: TranslationKey[] = ['action_Running', 'action_Jumping', 'action_Fighting', 'action_Dancing', 'action_Reading', 'action_Singing', 'action_PlayingInstrument', 'action_Swimming', 'action_Writing', 'action_Cooking', 'action_Painting', 'action_Climbing', 'action_Driving', 'action_Whispering', 'action_Yelling', 'action_Crying', 'action_Laughing', 'action_Pointing', 'action_Waving', 'action_Sneaking'];
const expressionOptions: TranslationKey[] = ['expression_Neutral', 'expression_Smiling', 'expression_Frowning', 'expression_Surprised', 'expression_Angry', 'expression_Sad', 'expression_Smirking', 'expression_Winking', 'expression_Pouting', 'expression_Scowling', 'expression_Grinning', 'expression_Shocked', 'expression_Confused', 'expression_Bored', 'expression_Shy', 'expression_Determined', 'expression_Arrogant', 'expression_Worried', 'expression_Mischievous', 'expression_Content'];
const emotionOptions: TranslationKey[] = ['emotion_Joyful', 'emotion_Melancholy', 'emotion_Furious', 'emotion_Anxious', 'emotion_Content', 'emotion_Curious', 'emotion_Depressed', 'emotion_Hopeful', 'emotion_Jealous', 'emotion_Proud', 'emotion_Remorseful', 'emotion_Serene', 'emotion_Terrified', 'emotion_Apathetic', 'emotion_Enthusiastic', 'emotion_Nostalgic', 'emotion_Optimistic', 'emotion_Pessimistic', 'emotion_Vengeful', 'emotion_Ecstatic'];
const lightingOptions: TranslationKey[] = ['lighting_GoldenHour', 'lighting_BlueHour', 'lighting_RimLighting', 'lighting_Backlighting', 'lighting_Studio', 'lighting_HarshSunlight', 'lighting_Moonlight', 'lighting_Neon', 'lighting_Candlelight', 'lighting_Chiaroscuro', 'lighting_Softbox', 'lighting_Hard', 'lighting_Diffused', 'lighting_Firelight', 'lighting_Underwater', 'lighting_Volumetric', 'lighting_Silhouette'];
const atmosphereOptions: TranslationKey[] = ['atmosphere_Misty', 'atmosphere_Foggy', 'atmosphere_Smoky', 'atmosphere_Ethereal', 'atmosphere_Gloomy', 'atmosphere_Festive', 'atmosphere_Serene', 'atmosphere_Tense', 'atmosphere_Mysterious', 'atmosphere_Ominous', 'atmosphere_Magical', 'atmosphere_Cyberpunk', 'atmosphere_Steampunk', 'atmosphere_Dreamlike', 'atmosphere_Apocalyptic', 'atmosphere_Romantic', 'atmosphere_Industrial'];
const fabricTextureOptions: TranslationKey[] = ['fabric_Silk', 'fabric_Leather', 'fabric_Denim', 'fabric_Wool', 'fabric_Cotton', 'fabric_Latex', 'fabric_Velvet', 'fabric_Sheer', 'fabric_Linen', 'fabric_Satin', 'fabric_Lace', 'fabric_Tweed', 'fabric_Fur', 'fabric_Spandex', 'fabric_Holographic', 'fabric_Chainmail', 'fabric_Burlap', 'fabric_Flannel', 'fabric_Suede', 'fabric_Canvas'];
const fabricEffectOptions: TranslationKey[] = ['fabricEffect_Wrinkled', 'fabricEffect_Torn', 'fabricEffect_Burnt', 'fabricEffect_Stained', 'fabricEffect_Frayed', 'fabricEffect_Pristine', 'fabricEffect_Worn', 'fabricEffect_Embroidered', 'fabricEffect_Sequined', 'fabricEffect_Wet', 'fabricEffect_Dusty', 'fabricEffect_Muddy', 'fabricEffect_Glowing', 'fabricEffect_Patchwork', 'fabricEffect_Pleated', 'fabricEffect_Quilted', 'fabricEffect_Ruffled', 'fabricEffect_AcidWashed', 'fabricEffect_Bleached', 'fabricEffect_Studded'];
const disasterOptions: TranslationKey[] = ['disaster_Earthquake', 'disaster_Volcano', 'disaster_Flood', 'disaster_Tornado', 'disaster_Meteor', 'disaster_Zombie', 'disaster_Wildfire', 'disaster_Tsunami', 'disaster_Hurricane', 'disaster_Blizzard', 'disaster_AlienInvasion', 'disaster_NuclearWar', 'disaster_Plague', 'disaster_RobotUprising', 'disaster_AsteroidImpact', 'disaster_Sandstorm', 'disaster_SolarFlare', 'disaster_BlackHole', 'disaster_DemonicInvasion', 'disaster_GiantMonster'];
const raceOptions: TranslationKey[] = ['race_Caucasian', 'race_Asian', 'race_African', 'race_Hispanic', 'race_Indigenous', 'race_MiddleEastern', 'race_FantasyElf', 'race_FantasyDwarf', 'race_FantasyOrc', 'race_Cyborg', 'race_Android', 'race_Vampire', 'race_Zombie', 'race_Fairy', 'race_Mermaid', 'race_Angel', 'race_Demon', 'race_Alien', 'race_Beastman', 'race_Elemental'];

const wardrobeData = {
    female: {
        wardrobeCatCoat: { items: ['Trench Coat', 'Leather Jacket', 'Blazer', 'Parka', 'Pea Coat', 'Bomber Jacket'], colors: ['Beige', 'Black', 'Red', 'Navy'] },
        wardrobeCatTop: { items: ['Blouse', 'Tank Top', 'Corset', 'Crop Top', 'Tube Top', 'Halter Top'], colors: ['White', 'Red', 'Black', 'Lace'] },
        wardrobeCatUnderwear: { items: ['Lace Bra', 'Sports Bra', 'Bandeau', 'Bustier', 'Garter Belt'], colors: ['Black', 'White', 'Red', 'Nude'] },
        wardrobeCatSwimwear: { items: ['Bikini', 'One-piece', 'Monokini', 'Tankini'], colors: ['Blue', 'Patterned', 'Black', 'White'] },
        wardrobeCatStockings: { items: ['Sheer', 'Fishnet', 'Opaque', 'Thigh-highs', 'Garter Stockings'], colors: ['Black', 'Nude', 'White', 'Red'] },
        wardrobeCatHighHeels: { items: ['Stiletto', 'Pump', 'Wedge', 'Platform', 'Sandal'], colors: ['Red', 'Black', 'Silver', 'Gold'] },
    },
    male: {
        wardrobeCatSuit: { items: ['Tuxedo', 'Business Suit', 'Three-piece Suit', 'Double-breasted Suit'], colors: ['Black', 'Navy', 'Grey', 'Pinstripe'] },
        wardrobeCatShirt: { items: ['Dress Shirt', 'Polo Shirt', 'T-shirt', 'Henley', 'Flannel Shirt'], colors: ['White', 'Blue', 'Black', 'Checked'] },
        wardrobeCatTie: { items: ['Bow Tie', 'Necktie', 'Ascot', 'Bolo Tie'], colors: ['Red', 'Striped', 'Polka Dot', 'Black'] },
        wardrobeCatBottoms: { items: ['Jeans', 'Trousers', 'Cargo Pants', 'Shorts', 'Chinos'], colors: ['Blue', 'Khaki', 'Black', 'Grey'] },
    },
    general: {
        wardrobeCatWeird: { items: ['Bunny Suit', 'Duck Suit', 'Burger Suit', 'Hotdog Costume', 'Inflatable T-Rex'], colors: ['Default'] },
        wardrobeCatParty: { items: ['Halloween Costume', 'Festive Sweater', 'Mardi Gras Beads', 'New Year Tiara'], colors: ['Themed'] },
        wardrobeCatOccupational: { items: ['Doctor Coat', 'Firefighter Gear', 'Police Uniform', 'Chef Apron', 'Astronaut Suit'], colors: ['Standard'] },
        wardrobeCatMasks: { items: ['Venetian Mask', 'Gas Mask', 'Masquerade Mask', 'Surgical Mask', 'Plague Doctor Mask'], colors: ['Ornate', 'Black', 'White'] },
    }
};

const cupSizes = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'];
const cupShapes = ['Round', 'Teardrop', 'Wide-set', 'Asymmetric', 'Slender', 'Bell Shape', 'Athletic'];

const MASK_COLORS = [
    { hex: '#FF1493', name: 'deep pink' }, { hex: '#00FF00', name: 'lime green' },
    { hex: '#00BFFF', name: 'deep sky blue' }, { hex: '#FFD700', name: 'gold' },
    { hex: '#FF4500', name: 'orange red' }, { hex: '#9400D3', name: 'dark violet' },
    { hex: '#00FFFF', name: 'cyan' }, { hex: '#ADFF2F', name: 'green yellow' }
];


// --- HELPER FUNCTIONS ---
const dataUrlToBlob = (dataUrl: string) => {
    if (!dataUrl) return { mimeType: null, data: null };
    const parts = dataUrl.split(',');
    if (parts.length < 2) return { mimeType: null, data: null };
    const mimeType = parts[0].match(/:(.*?);/)?.[1];
    const base64Data = parts[1];
    return { mimeType, data: base64Data };
};

// --- SUB-MODAL COMPONENTS ---
interface SubModalProps {
    title: React.ReactNode;
    onClose: () => void;
    children: React.ReactNode;
    footer: React.ReactNode;
    onBack?: () => void;
}

const SubModal: React.FC<SubModalProps> = ({ title, onClose, children, footer, onBack }) => (
    <div className="editor-sub-modal-backdrop">
        <div className="editor-sub-modal-content">
            <header className="editor-sub-modal-header">
                <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem'}}>
                    {onBack && <button className="icon-btn" onClick={onBack}><ArrowLeftIcon /></button>}
                    <h4>{title}</h4>
                </div>
                <button className="icon-btn" onClick={onClose}><XIcon /></button>
            </header>
            <div className="editor-sub-modal-body">{children}</div>
            <footer className="editor-sub-modal-footer">{footer}</footer>
        </div>
    </div>
);

// --- MODAL IMPLEMENTATIONS ---

const HairstyleEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [style, setStyle] = useState(hairstyleStyleOptions[0]);
    const [color, setColor] = useState(hairstyleColorOptions[0]);

    return (
        <SubModal
            title={t('subModalHairstyleTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ style: t(style), color: t(color) })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{ gap: '1.5rem' }}>
                <div>
                    <label className="form-label">{t('optionStyle')}</label>
                    <div className="editor-option-grid">
                        {hairstyleStyleOptions.map(s => (<button key={s} className={`editor-option-btn ${style === s ? 'active' : ''}`} onClick={() => setStyle(s)}>{t(s)}</button>))}
                    </div>
                </div>
                <div>
                    <label className="form-label">{t('optionColor')}</label>
                    <div className="editor-option-grid">
                        {hairstyleColorOptions.map(c => (<button key={c} className={`editor-option-btn ${color === c ? 'active' : ''}`} onClick={() => setColor(c)}>{t(c)}</button>))}
                    </div>
                </div>
            </div>
        </SubModal>
    );
}

const WardrobeSelector = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [path, setPath] = useState<{ gender: 'female' | 'male' | 'general' | null, category: TranslationKey | null }>({ gender: null, category: null });
    const [selection, setSelection] = useState({ item: '', color: '' });

    const handleGenderSelect = (gender) => setPath({ gender, category: null });
    const handleCategorySelect = (category) => setPath(prev => ({ ...prev, category }));
    const handleBack = () => {
        if (path.category) {
            setPath(prev => ({ ...prev, category: null }));
            setSelection({ item: '', color: '' });
        }
        else if (path.gender) setPath({ gender: null, category: null });
    };

    const currentData = path.gender && path.category ? wardrobeData[path.gender]?.[path.category] : null;

    return (
        <SubModal
            title={t(path.category || (path.gender ? `wardrobe${path.gender.charAt(0).toUpperCase() + path.gender.slice(1)}` as TranslationKey : 'subModalWardrobeTitle'))}
            onClose={onClose}
            onBack={path.gender ? handleBack : undefined}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>{currentData && <button className="btn btn-primary" onClick={() => onApply({ ...path, ...selection })} disabled={!selection.item || !selection.color}>{t('applyButton')}</button>}</>}
        >
            <div className="form-group">
                {!path.gender ? (
                    <div className="editor-option-grid">
                        <button className="editor-option-btn" onClick={() => handleGenderSelect('female')}>{t('wardrobeFemale')}</button>
                        <button className="editor-option-btn" onClick={() => handleGenderSelect('male')}>{t('wardrobeMale')}</button>
                        <button className="editor-option-btn" onClick={() => handleGenderSelect('general')}>{t('wardrobeGeneral')}</button>
                    </div>
                ) : !path.category ? (
                    <div className="editor-option-grid">
                        {Object.keys(wardrobeData[path.gender]).map(cat => <button key={cat} className="editor-option-btn" onClick={() => handleCategorySelect(cat as TranslationKey)}>{t(cat as TranslationKey)}</button>)}
                    </div>
                ) : currentData ? (
                    <div style={{display: 'flex', flexDirection: 'column', gap: '1.5rem'}}>
                        <div>
                            <label className="form-label">{t('optionStyle')}</label>
                            <div className="editor-option-grid">
                                {currentData.items.map(item => <button key={item} className={`editor-option-btn ${selection.item === item ? 'active' : ''}`} onClick={() => setSelection(prev => ({...prev, item}))}>{item}</button>)}
                            </div>
                        </div>
                        <div>
                            <label className="form-label">{t('optionColor')}</label>
                            <div className="editor-option-grid">
                                {currentData.colors.map(color => <button key={color} className={`editor-option-btn ${selection.color === color ? 'active' : ''}`} onClick={() => setSelection(prev => ({...prev, color}))}>{color}</button>)}
                            </div>
                        </div>
                    </div>
                ) : <p>{t('backButton')} to select another category.</p>}
            </div>
        </SubModal>
    );
}

const HeightEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [height, setHeight] = useState(1.7);
    
    return (
        <SubModal 
            title={t('subModalHeightTitle')} 
            onClose={onClose} 
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ height })}>{t('applyButton')}</button></>}
        >
            <>
                <label className="form-label">{t('height')}: {height.toFixed(2)}{t('meter')}</label>
                <input type="range" min="1.2" max="3.0" step="0.01" value={height} onChange={e => setHeight(parseFloat(e.target.value))} style={{width: '100%'}}/>
            </>
        </SubModal>
    );
};

const BodyShapeEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [shape, setShape] = useState(bodyShapeOptions[2]);
    return (
        <SubModal
            title={t('subModalBodyShapeTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ shape: t(shape) })}>{t('applyButton')}</button></>}
        >
            <div className="editor-option-grid">{bodyShapeOptions.map(opt => (<button key={opt} className={`editor-option-btn ${shape === opt ? 'active' : ''}`} onClick={() => setShape(opt)}>{t(opt)}</button>))}</div>
        </SubModal>
    );
}

const CupEditor = ({ onApply, onClose, type }) => {
    const { t } = useLanguage();
    const options = type === 'size' ? cupSizes : cupShapes;
    const [selection, setSelection] = useState(options[0]);
    return (
        <SubModal
            title={type === 'size' ? t('subModalCupSizeTitle') : t('subModalCupShapeTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ [type]: selection })}>{t('applyButton')}</button></>}
        >
            <div className="editor-option-grid">{options.map(opt => <button key={opt} className={`editor-option-btn ${selection === opt ? 'active' : ''}`} onClick={() => setSelection(opt)}>{opt}</button>)}</div>
        </SubModal>
    );
};

const BeardEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [style, setStyle] = useState(beardStyleOptions[0]);
    const [density, setDensity] = useState(0.5);
    return (
        <SubModal
            title={t('subModalBeardTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ style: t(style), density })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{gap: '1.5rem'}}>
                <div>
                    <label className="form-label">{t('beardStyle')}</label>
                    <div className="editor-option-grid">{beardStyleOptions.map(s => <button key={s} className={`editor-option-btn ${style === s ? 'active' : ''}`} onClick={() => setStyle(s)}>{t(s)}</button>)}</div>
                </div>
                {style !== 'beard_CleanShaven' && 
                    <div>
                        <label className="form-label">{t('beardDensity')}: {Math.round(density * 100)}%</label>
                        <input type="range" min="0.1" max="1" step="0.1" value={density} onChange={e => setDensity(parseFloat(e.target.value))} style={{width: '100%'}}/>
                    </div>
                }
            </div>
        </SubModal>
    );
};

const SkinEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [color, setColor] = useState(skinColorOptions[2]);
    const [effect, setEffect] = useState(skinEffectOptions[0]);
    return (
        <SubModal
            title={t('subModalSkinTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ color: t(color), effect: t(effect) })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{ gap: '1.5rem' }}>
                <div>
                    <label className="form-label">{t('skinColor')}</label>
                    <div className="editor-option-grid">{skinColorOptions.map(c => <button key={c} className={`editor-option-btn ${color === c ? 'active' : ''}`} onClick={() => setColor(c)}>{t(c)}</button>)}</div>
                </div>
                <div>
                    <label className="form-label">{t('skinEffect')}</label>
                    <div className="editor-option-grid">{skinEffectOptions.map(e => <button key={e} className={`editor-option-btn ${effect === e ? 'active' : ''}`} onClick={() => setEffect(e)}>{t(e)}</button>)}</div>
                </div>
            </div>
        </SubModal>
    );
};

const PoseActionEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [pose, setPose] = useState(poseOptions[0]);
    const [action, setAction] = useState(actionOptions[0]);
    return (
        <SubModal
            title={t('subModalPoseTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ pose: t(pose), action: t(action) })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{ gap: '1.5rem' }}>
                <div>
                    <label className="form-label">{t('pose')}</label>
                    <div className="editor-option-grid">{poseOptions.map(p => <button key={p} className={`editor-option-btn ${pose === p ? 'active' : ''}`} onClick={() => setPose(p)}>{t(p)}</button>)}</div>
                </div>
                <div>
                    <label className="form-label">{t('action')}</label>
                    <div className="editor-option-grid">{actionOptions.map(a => <button key={a} className={`editor-option-btn ${action === a ? 'active' : ''}`} onClick={() => setAction(a)}>{t(a)}</button>)}</div>
                </div>
            </div>
        </SubModal>
    );
};

const ExpressionEmotionEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [expression, setExpression] = useState(expressionOptions[0]);
    const [emotion, setEmotion] = useState(emotionOptions[0]);
    return (
        <SubModal
            title={t('subModalExpressionTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ expression: t(expression), emotion: t(emotion) })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{ gap: '1.5rem' }}>
                <div>
                    <label className="form-label">{t('expression')}</label>
                    <div className="editor-option-grid">{expressionOptions.map(e => <button key={e} className={`editor-option-btn ${expression === e ? 'active' : ''}`} onClick={() => setExpression(e)}>{t(e)}</button>)}</div>
                </div>
                <div>
                    <label className="form-label">{t('emotion')}</label>
                    <div className="editor-option-grid">{emotionOptions.map(e => <button key={e} className={`editor-option-btn ${emotion === e ? 'active' : ''}`} onClick={() => setEmotion(e)}>{t(e)}</button>)}</div>
                </div>
            </div>
        </SubModal>
    );
};

const FabricEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [texture, setTexture] = useState(fabricTextureOptions[0]);
    const [effect, setEffect] = useState(fabricEffectOptions[0]);
    return (
        <SubModal
            title={t('subModalFabricTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ texture: t(texture), effect: t(effect) })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{ gap: '1.5rem' }}>
                <div>
                    <label className="form-label">{t('texture')}</label>
                    <div className="editor-option-grid">{fabricTextureOptions.map(tex => <button key={tex} className={`editor-option-btn ${texture === tex ? 'active' : ''}`} onClick={() => setTexture(tex)}>{t(tex)}</button>)}</div>
                </div>
                <div>
                    <label className="form-label">{t('effect')}</label>
                    <div className="editor-option-grid">{fabricEffectOptions.map(eff => <button key={eff} className={`editor-option-btn ${effect === eff ? 'active' : ''}`} onClick={() => setEffect(eff)}>{t(eff)}</button>)}</div>
                </div>
            </div>
        </SubModal>
    );
};

const DisasterEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [disaster, setDisaster] = useState(disasterOptions[0]);
    return (
        <SubModal
            title={t('subModalDisasterTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ disaster: t(disaster) })}>{t('applyButton')}</button></>}
        >
            <div className="editor-option-grid">{disasterOptions.map(d => <button key={d} className={`editor-option-btn ${disaster === d ? 'active' : ''}`} onClick={() => setDisaster(d)}>{t(d)}</button>)}</div>
        </SubModal>
    );
};

const LightingEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [lighting, setLighting] = useState(lightingOptions[0]);
    const [atmosphere, setAtmosphere] = useState(atmosphereOptions[0]);
    return (
        <SubModal
            title={t('subModalLightingTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ lighting: t(lighting), atmosphere: t(atmosphere) })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{ gap: '1.5rem' }}>
                <div>
                    <label className="form-label">{t('lighting')}</label>
                    <div className="editor-option-grid">{lightingOptions.map(l => <button key={l} className={`editor-option-btn ${lighting === l ? 'active' : ''}`} onClick={() => setLighting(l)}>{t(l)}</button>)}</div>
                </div>
                <div>
                    <label className="form-label">{t('atmosphere')}</label>
                    <div className="editor-option-grid">{atmosphereOptions.map(a => <button key={a} className={`editor-option-btn ${atmosphere === a ? 'active' : ''}`} onClick={() => setAtmosphere(a)}>{t(a)}</button>)}</div>
                </div>
            </div>
        </SubModal>
    );
};

const RaceEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [race, setRace] = useState(raceOptions[0]);
    return (
        <SubModal
            title={t('subModalRaceTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ race: t(race) })}>{t('applyButton')}</button></>}
        >
            <div className="editor-option-grid">{raceOptions.map(r => <button key={r} className={`editor-option-btn ${race === r ? 'active' : ''}`} onClick={() => setRace(r)}>{t(r)}</button>)}</div>
        </SubModal>
    );
};

const SceneEditor = ({ onApply, onClose, getAiClient }) => {
    const { t } = useLanguage();
    const [scenePrompt, setScenePrompt] = useState('');
    const [sceneIdeas, setSceneIdeas] = useState<string[]>([]);
    const [isGeneratingIdeas, setIsGeneratingIdeas] = useState(false);

    const generateIdeas = async () => {
        if (!scenePrompt) return;
        setIsGeneratingIdeas(true);
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI client not ready");
            const {Type} = await import('@google/genai');

            const prompt = `Based on the core idea "${scenePrompt}", generate a list of 5 more specific and creative scene variations.`;
             const response = await aiClient.models.generateContent({ model: 'gemini-2.5-flash', contents: prompt, config: { responseMimeType: "application/json", responseSchema: { type: Type.OBJECT, properties: { scenes: { type: Type.ARRAY, items: {type: Type.STRING} } }, required: ["scenes"] } } });
            const result = JSON.parse(response.text);
            setSceneIdeas(result.scenes || []);
        } catch (e) { console.error(e); } finally { setIsGeneratingIdeas(false); }
    }
    
    return (
        <SubModal
            title={t('subModalSceneTitle')}
            onClose={onClose}
            footer={<button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>}
        >
            <div className="form-group" style={{gap: '1rem'}}>
                <textarea className="textarea-field" rows={3} placeholder={t('scenePrompt')} value={scenePrompt} onChange={e => setScenePrompt(e.target.value)} />
                <button className="btn btn-secondary" onClick={generateIdeas} disabled={!scenePrompt || isGeneratingIdeas}>{isGeneratingIdeas ? t('generatingButton') : t('sceneGenerateSubcategories')}</button>
                {isGeneratingIdeas && <div style={{display: 'flex', justifyContent: 'center'}}><LoadingSpinner /></div>}
                {sceneIdeas.length > 0 && (<div className="editor-option-grid">{sceneIdeas.map((idea, i) => (<button key={i} className="editor-option-btn" style={{textAlign: 'left', height: 'auto', minHeight: '60px'}} onClick={() => onApply({ scene: idea })}>{idea}</button>))}</div>)}
                {scenePrompt && sceneIdeas.length === 0 && (<button className="btn btn-primary" onClick={() => onApply({ scene: scenePrompt })}>{t('applyButton')} "{scenePrompt}"</button>)}
            </div>
        </SubModal>
    );
}

const EnvironmentEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [season, setSeason] = useState<TranslationKey | ''>('');
    const [weather, setWeather] = useState<TranslationKey | ''>('');
    const [time, setTime] = useState<TranslationKey | ''>('');
    const [intensity, setIntensity] = useState(0.5);

    const seasons: TranslationKey[] = ['seasonSpring', 'seasonSummer', 'seasonAutumn', 'seasonWinter'];
    const weathers: TranslationKey[] = ['weatherSunny', 'weatherCloudy', 'weatherRainy', 'weatherSnowy', 'weatherStormy', 'weatherFoggy', 'weatherHail', 'weatherSandstorm'];
    const times: TranslationKey[] = ['timeMorning', 'timeNoon', 'timeAfternoon', 'timeEvening', 'timeNight', 'timeDawn', 'timeDusk', 'timeGoldenHour', 'timeBlueHour'];
    
    const showIntensitySlider = weather === 'weatherRainy' || weather === 'weatherSnowy';

    return (
        <SubModal
            title={t('subModalEnvironmentTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ season: season ? t(season) : '', weather: weather ? t(weather): '', time: time ? t(time) : '', intensity })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{gap: '1.5rem'}}>
                <div>
                    <label className="form-label">{t('season')}</label>
                    <div className="editor-option-grid">{seasons.map(s => (<button key={s} className={`editor-option-btn ${season === s ? 'active' : ''}`} onClick={() => setSeason(s)}>{t(s)}</button>))}</div>
                </div>
                <div>
                    <label className="form-label">{t('weather')}</label>
                    <div className="editor-option-grid">{weathers.map(w => (<button key={w} className={`editor-option-btn ${weather === w ? 'active' : ''}`} onClick={() => setWeather(w)}>{t(w)}</button>))}</div>
                    {showIntensitySlider && (<div style={{marginTop: '1rem'}}><label className="form-label">{weather === 'weatherRainy' ? t('rainIntensity') : t('snowIntensity')}</label><input type="range" min="0" max="1" step="0.1" value={intensity} onChange={e => setIntensity(parseFloat(e.target.value))} style={{width: '100%'}}/></div>)}
                </div>
                <div>
                    <label className="form-label">{t('time')}</label>
                    <div className="editor-option-grid">{times.map(tKey => (<button key={tKey} className={`editor-option-btn ${time === tKey ? 'active' : ''}`} onClick={() => setTime(tKey)}>{t(tKey)}</button>))}</div>
                </div>
            </div>
        </SubModal>
    );
};

const AgeGenderEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [gender, setGender] = useState('');
    const [age, setAge] = useState<number>(25);

    return (
        <SubModal
            title={t('subModalAgeGenderTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ gender, age })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{gap: '1.5rem'}}>
                <div>
                    <label className="form-label">{t('genderLabel')}</label>
                    <div className="editor-option-grid">
                        <button className={`editor-option-btn ${gender === 'Male' ? 'active' : ''}`} onClick={() => setGender('Male')}>{t('genderOptionMale')}</button>
                        <button className={`editor-option-btn ${gender === 'Female' ? 'active' : ''}`} onClick={() => setGender('Female')}>{t('genderOptionFemale')}</button>
                    </div>
                </div>
                <div>
                    <label className="form-label">{t('age')}</label>
                    <input
                        type="number"
                        className="input-field"
                        value={age}
                        onChange={e => {
                            const val = parseInt(e.target.value, 10);
                            setAge(isNaN(val) ? 1 : val);
                        }}
                        min="1"
                        max="100"
                    />
                </div>
            </div>
        </SubModal>
    );
};

const CompositionEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [view, setView] = useState<TranslationKey>('viewpointEyeLevel');
    const [lens, setLens] = useState<TranslationKey>('lensStandard');
    const viewpoints: TranslationKey[] = ['viewpointEyeLevel', 'viewpointHighAngle', 'viewpointLowAngle', 'viewpointDutchAngle', 'viewpointBirdsEye', 'viewpointWormsEye', 'viewpointCloseUp', 'viewpointMediumShot', 'viewpointLongShot', 'viewpointEstablishingShot', 'viewpointOverTheShoulder', 'viewpointPOV', 'viewpointFoundFootage', 'viewpointSelfie', 'viewpointPortrait', 'viewpointGroupShot', 'viewpointFullBody', 'viewpointCowboyShot', 'viewpointExtremeCloseUp', 'viewpointTwoShot'];
    const lenses: TranslationKey[] = ['lensWide', 'lensStandard', 'lensTelephoto', 'lensPrime', 'lensZoom', 'lensFisheye', 'lensMacro', 'lensAnamorphic', 'lensTiltShift', 'lensSoftFocus', 'lensDeepFocus', 'lensShallowDOF'];

    return (
        <SubModal
            title={t('subModalCompositionTitle')}
            onClose={onClose}
            footer={<><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button><button className="btn btn-primary" onClick={() => onApply({ view: t(view), lens: t(lens) })}>{t('applyButton')}</button></>}
        >
            <div className="form-group" style={{ gap: '1.5rem' }}>
                <div>
                    <label className="form-label">{t('compositionView')}</label>
                    <div className="editor-option-grid">
                        {viewpoints.map(v => (<button key={v} className={`editor-option-btn ${view === v ? 'active' : ''}`} onClick={() => setView(v)}>{t(v)}</button>))}
                    </div>
                </div>
                <div>
                    <label className="form-label">{t('compositionLens')}</label>
                    <div className="editor-option-grid">
                        {lenses.map(l => (<button key={l} className={`editor-option-btn ${lens === l ? 'active' : ''}`} onClick={() => setLens(l)}>{t(l)}</button>))}
                    </div>
                </div>
            </div>
        </SubModal>
    );
};

const ResizeEditor = ({ onApply, onClose }) => {
    const { t } = useLanguage();
    const [aspectRatio, setAspectRatio] = useState('1:1');
    const ratios = ['1:1', '16:9', '9:16', '4:3', '3:4'];

    return (
        <SubModal
            title={t('subModalResizeTitle')}
            onClose={onClose}
            footer={
                <>
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                    <button className="btn btn-primary" onClick={() => onApply({ aspectRatio })}>{t('applyButton')}</button>
                </>
            }
        >
            <p style={{marginBottom: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem'}}>
                The AI will attempt to redraw and expand the image to the new aspect ratio. Results may vary.
            </p>
            <div className="editor-option-grid">
                {ratios.map(ratio => (
                    <button
                        key={ratio}
                        className={`editor-option-btn ${aspectRatio === ratio ? 'active' : ''}`}
                        onClick={() => setAspectRatio(ratio)}
                    >
                        {ratio}
                    </button>
                ))}
            </div>
        </SubModal>
    );
};

const MagicWardrobeModal = ({ onApplyAndClose, onClose, getAiClient, initialImage }) => {
    const { t } = useLanguage();
    const [mainSubject, setMainSubject] = useState<string | null>(initialImage);
    const [referenceItems, setReferenceItems] = useState<{ id: number; image: string; prompt: string; label: string; }[]>([]);
    const [globalInstructions, setGlobalInstructions] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [status, setStatus] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [resultImage, setResultImage] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>, target: 'main' | 'reference') => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const dataUrl = reader.result as string;
                if (target === 'main') {
                    setMainSubject(dataUrl);
                } else {
                    setReferenceItems(prev => [...prev, { id: Date.now(), image: dataUrl, prompt: '', label: '' }]);
                }
            };
            reader.readAsDataURL(file);
        }
    };
    
    const updateReferencePrompt = (id: number, prompt: string) => {
        setReferenceItems(items => items.map(item => item.id === id ? { ...item, prompt } : item));
    };

    const updateReferenceLabel = (id: number, label: string) => {
        setReferenceItems(items => items.map(item => item.id === id ? { ...item, label } : item));
    };

    const deleteReferenceItem = (id: number) => {
        setReferenceItems(items => items.filter(item => item.id !== id));
    };


    const handleGenerate = async () => {
        if (!mainSubject || referenceItems.length === 0) return;
        setIsLoading(true);
        setError(null);
        setResultImage(null);
        setStatus('Preparing images and instructions...');

        try {
            const genAI = await getAiClient();
            if (!genAI) throw new Error("AI Client not available.");

            const parts: any[] = [];

            // New Persona and Core Directive
            parts.push({
              text: `
**PERSONA:** You are an automated, high-fidelity **Digital Tailoring Engine**.

**CORE DIRECTIVE:**
Your SOLE function is to replace the clothing on a target individual (the "Main Subject") using apparel sourced from "Reference Images".

**ABSOLUTE RULES (VIOLATION = TOTAL FAILURE):**
1.  **SINGLE OCCUPANCY:** The final rendered frame **MUST** contain exactly **ONE** person. This person **MUST** be the one from the "Main Subject Image". The appearance of any additional people is a critical failure.
2.  **IDENTITY PRESERVATION:** The face, hair, body shape, and identity of the "Main Subject" **MUST** remain unchanged.
3.  **SCENE INTEGRITY:** The background and environment from the "Main Subject Image" **MUST** be preserved perfectly.
4.  **REFERENCE IS FOR CLOTHING ONLY:** Do **NOT** copy people, faces, or poses from the reference images. They are a clothing catalog.
---
`
            });
            
            // Main Subject
            parts.push({
              text: `
**INPUT 1: Main Subject Image**
This image contains the person and scene. This person's clothes will be replaced.
`
            });
            const { mimeType: mainMime, data: mainData } = dataUrlToBlob(mainSubject);
            if (!mainMime || !mainData) throw new Error("Invalid main subject image.");
            parts.push({ inlineData: { mimeType: mainMime, data: mainData } });

            // Reference Items
            parts.push({
              text: `
**INPUT 2: Reference Images (Clothing Catalog)**
These images contain the clothing items to be extracted and applied to the Main Subject.
`
            });
            referenceItems.forEach((item, index) => {
              const { mimeType, data } = dataUrlToBlob(item.image);
              if (!mimeType || !data) throw new Error(`Invalid image for Reference Item ${index + 1}.`);

              const userInstruction = item.prompt || 'this outfit';
              parts.push({ text: `\n- **Reference Item ${index + 1}**\n  - **Label:** "${item.label || 'Unlabeled Clothing'}"\n  - **User Instruction:** "${userInstruction}"` });
              parts.push({ inlineData: { mimeType, data } });
            });

            // Global Instructions
            if (globalInstructions) {
              parts.push({ text: `\n**Global Styling Notes:** "${globalInstructions}"\n` });
            }

            // Execution Algorithm
            parts.push({
              text: `
---
**EXECUTION ALGORITHM:**
1.  **LOCK TARGET:** Isolate the person in the "Main Subject Image". Freeze their identity, body, pose, and the scene background.
2.  **EXTRACT ASSETS:** For each "Reference Image", use its **Label** (e.g., 'shirt', 'shoes') to identify the item type. Then, perform a virtual 'cutout' of the clothing piece described in the 'User Instruction'. Discard everything else from the reference image.
3.  **ASSEMBLE OUTFIT:** Combine **ALL** extracted clothing assets from Step 2 into a **SINGLE** composite outfit.
4.  **APPLY OUTFIT:** **REMOVE** the original clothing from the "Main Subject" and **DRESS** them in the newly assembled outfit from Step 3. Use the item **Labels** to ensure correct placement (e.g., shoes go on feet, hat goes on head, shirt goes on torso). Ensure a realistic fit to the subject's body and pose.
5.  **RENDER FINAL FRAME:** Output the final image, ensuring all Absolute Rules are met. The final output must be **ONLY THE IMAGE**.
`
            });

            setStatus('Generating new look...');
            const response = await genAI.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: parts },
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
            });

            const imageResponsePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
            if (imageResponsePart?.inlineData) {
                const imageUrl = `data:${imageResponsePart.inlineData.mimeType};base64,${imageResponsePart.inlineData.data}`;
                setResultImage(imageUrl);
            } else {
                throw new Error(response.text || "AI failed to return an image. It might be due to a safety policy violation or an inability to fulfill the complex request.");
            }
        } catch (err) {
            console.error(err);
            setError((err as Error).message);
        } finally {
            setIsLoading(false);
            setStatus('');
        }
    };

    return (
        <div className="prompt-generator-modal-backdrop">
             <div className="realistic-cosplay-modal-content">
                <header className="prompt-generator-modal-header">
                    <h3>{t('toolMagicWardrobe')}</h3>
                    <button className="icon-btn" onClick={onClose}><XIcon /></button>
                </header>
                <div className="rcm-body">
                    <div className="rcm-sidebar">
                        <input type="file" ref={fileInputRef} onChange={(e) => handleFileChange(e, e.currentTarget.dataset.target as 'main' | 'reference')} style={{ display: 'none' }} accept="image/*"/>

                        <SidebarSection title="Main Subject">
                            {mainSubject ? (
                                <div className="image-preview-container">
                                    <img src={mainSubject} alt="Main Subject" className="image-preview" />
                                    <button type="button" className="icon-btn btn-remove-image" onClick={() => setMainSubject(null)}><XIcon/></button>
                                </div>
                            ) : (
                                <button type="button" className="btn btn-secondary" onClick={() => { fileInputRef.current.dataset.target = 'main'; fileInputRef.current?.click()}}><UploadIcon/> Upload Subject Image</button>
                            )}
                        </SidebarSection>
                        
                        <SidebarSection title="Reference Items">
                            <div className="magic-edit-annotations" style={{maxHeight: '300px', paddingRight: '0.5rem'}}>
                                {referenceItems.map((item, index) => (
                                    <div key={item.id} className="annotation-item" style={{padding: '0.75rem', gap: '0.5rem'}}>
                                        <div style={{display: 'flex', gap: '0.75rem', alignItems: 'flex-start'}}>
                                            <img src={item.image} alt={`Ref ${index + 1}`} style={{width: '60px', height: '60px', objectFit: 'cover', borderRadius: '0.375rem'}}/>
                                            <div style={{flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem'}}>
                                                <input
                                                    type="text"
                                                    className="input-field"
                                                    value={item.label}
                                                    onChange={(e) => updateReferenceLabel(item.id, e.target.value)}
                                                    placeholder={`Label (e.g., Shirt, Shoes)`}
                                                    style={{ padding: '0.5rem 0.75rem', fontSize: '0.875rem' }}
                                                />
                                                 <textarea
                                                    className="textarea-field"
                                                    rows={2}
                                                    value={item.prompt}
                                                    onChange={(e) => updateReferencePrompt(item.id, e.target.value)}
                                                    placeholder={`Instruction for item ${index+1}...`}
                                                />
                                            </div>
                                            <button className="icon-btn" onClick={() => deleteReferenceItem(item.id)}><TrashIcon/></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <button className="btn btn-secondary" onClick={() => { fileInputRef.current.dataset.target = 'reference'; fileInputRef.current?.click()}}>
                                <PlusIcon/> Add Reference Item
                            </button>
                        </SidebarSection>

                         <SidebarSection title="Overall Instructions">
                            <textarea
                                className="textarea-field"
                                rows={3}
                                value={globalInstructions}
                                onChange={(e) => setGlobalInstructions(e.target.value)}
                                placeholder="e.g., maintain a vintage photo style..."
                            />
                         </SidebarSection>
                    </div>
                    <div className="rcm-result-panel" style={{flexGrow: 1, width: 'auto'}}>
                        {isLoading ? (
                            <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem'}}>
                                <LoadingSpinner />
                                <p className="placeholder-text">{status}</p>
                            </div>
                        ) : error ? (
                             <span style={{ color: '#f87171', padding: '1rem', textAlign: 'center' }}>
                                <strong>Error:</strong> {error}
                            </span>
                        ) : resultImage ? (
                            <img src={resultImage} alt="Magic Wardrobe Result" className="rcm-generated-image" />
                        ) : (
                            <p className="placeholder-text">{t('imageResultPlaceholder')}</p>
                        )}
                    </div>
                </div>
                 <footer className="prompt-generator-modal-footer">
                    {error && <p className="rcm-body error-text" style={{ marginRight: 'auto' }}>{error}</p>}
                    <button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button>
                    <button className="btn btn-secondary" onClick={handleGenerate} disabled={isLoading || !mainSubject || referenceItems.length === 0}>
                        {isLoading ? t('generatingButton') : t('generateButton')}
                    </button>
                    <button className="btn btn-primary" onClick={() => onApplyAndClose(resultImage)} disabled={!resultImage || isLoading}>
                        {t('applyButton')}
                    </button>
                </footer>
            </div>
        </div>
    );
};


// --- MAIN EDITOR COMPONENT ---

export const ImageEditorModal = ({ initialImage, onClose, getAiClient, onImageUpdate, onOpenPromptGenerator }) => {
    const { t } = useLanguage();
    const [currentImage, setCurrentImage] = useState(initialImage);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeSubModal, setActiveSubModal] = useState<string | null>(null);
    const [stagedEdits, setStagedEdits] = useState<Record<string, any>>({});
    const imageInputRef = useRef<HTMLInputElement>(null);

    // --- Magic Edit State ---
    const [activeTool, setActiveTool] = useState<string | null>(null);
    const [annotations, setAnnotations] = useState([]);
    const [isDrawing, setIsDrawing] = useState(false);
    const [brushSize, setBrushSize] = useState(40);
    const [enhanceQuality, setEnhanceQuality] = useState(false);
    const imageRef = useRef<HTMLImageElement>(null);
    const maskCanvasRef = useRef<HTMLCanvasElement>(null);
    const activeAnnotationIdRef = useRef<number | null>(null);

    useEffect(() => {
      onImageUpdate(currentImage);
    }, [currentImage, onImageUpdate]);

    const handleUploadClick = () => {
        if (imageInputRef.current) {
            imageInputRef.current.value = null;
        }
        imageInputRef.current?.click();
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setCurrentImage(reader.result as string);
                setStagedEdits({});
                setAnnotations([]); // Reset annotations on new image
                setActiveTool(null);
            };
            reader.readAsDataURL(file);
        }
    };
    
    // --- Canvas & Drawing Logic ---
    
    const redrawAllMasks = () => {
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
    };

    useLayoutEffect(() => {
        if (activeTool === 'magicWand' && imageRef.current && maskCanvasRef.current) {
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
            
            // Initial sync
            const rect = image.getBoundingClientRect();
            const containerRect = image.parentElement.getBoundingClientRect();
            canvas.style.left = `${rect.left - containerRect.left}px`;
            canvas.style.top = `${rect.top - containerRect.top}px`;
            canvas.width = rect.width;
            canvas.height = rect.height;
            redrawAllMasks();

            return () => resizeObserver.disconnect();
        }
    }, [activeTool, currentImage, annotations, brushSize]);
    
    const getCoords = (e) => {
        const canvas = maskCanvasRef.current;
        if (!canvas) return null;
        const rect = canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        };
    };

    const handleMouseDown = (e) => {
        if (e.button !== 0) return;
        const coords = getCoords(e);
        if (!coords) return;
        
        setIsDrawing(true);

        const newId = Date.now();
        activeAnnotationIdRef.current = newId;
        const newPath = new Path2D();
        newPath.moveTo(coords.x, coords.y);

        const newAnnotation = {
            id: newId,
            name: `Annotation ${annotations.length + 1}`,
            prompt: '',
            color: MASK_COLORS[annotations.length % MASK_COLORS.length],
            path: newPath,
            locked: false,
        };
        setAnnotations(prev => [...prev, newAnnotation]);

        const ctx = maskCanvasRef.current.getContext('2d');
        ctx.beginPath();
        ctx.moveTo(coords.x, coords.y);
    };

    const handleMouseMove = (e) => {
        if (!isDrawing) return;
        const coords = getCoords(e);
        if (!coords) return;
        
        const currentAnnotation = annotations.find(a => a.id === activeAnnotationIdRef.current);
        if (!currentAnnotation) return;

        currentAnnotation.path.lineTo(coords.x, coords.y);

        const ctx = maskCanvasRef.current.getContext('2d');
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = currentAnnotation.color.hex;
        ctx.globalAlpha = 0.6;
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(coords.x, coords.y);
    };
    
    const handleMouseUp = () => {
        setIsDrawing(false);
        activeAnnotationIdRef.current = null;
        const ctx = maskCanvasRef.current?.getContext('2d');
        if (ctx) ctx.beginPath(); // Finalize the current path
    };

    // --- Generation Logic ---

    const handleGenerateMagicEdit = async () => {
        const activeAnnotations = annotations.filter(a => a.prompt.trim() && !a.locked);
        if (activeAnnotations.length === 0 && !enhanceQuality) return;

        setIsLoading(true);
        setError(null);
        
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not ready");
            
            let prompt = '';
            let imagePart;

            if (activeAnnotations.length > 0) {
                // 1. Create masked image for visual prompting
                const tempCanvas = document.createElement('canvas');
                const tempCtx = tempCanvas.getContext('2d');
                const img = new Image();
                img.src = currentImage;
                await new Promise(resolve => { img.onload = resolve });

                tempCanvas.width = img.naturalWidth;
                tempCanvas.height = img.naturalHeight;
                tempCtx.drawImage(img, 0, 0);

                const scaleX = img.naturalWidth / maskCanvasRef.current.width;
                const scaleY = img.naturalHeight / maskCanvasRef.current.height;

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
                imagePart = { inlineData: { mimeType, data } };

                // 2. Build inpainting prompt
                const intro = `**AI TASK: PRECISION IMAGE INPAINTING** ...`; // (omitted for brevity)
                const instructions = activeAnnotations.map(a => `- In the area marked with **${a.color.name}** (labeled "${a.name}"), change it to: "${a.prompt}"`).join('\n');
                const quality = enhanceQuality ? "\n\n**QUALITY ENHANCEMENT:** After applying the edits, upscale the entire image to 2K resolution, enhancing details and clarity across the board while maintaining the original composition and unedited areas." : "";
                const outro = `\n\n**FINAL OUTPUT:** ...`; // (omitted for brevity)
                prompt = `${intro}\n\n${instructions}${quality}${outro}`;

            } else { // enhanceQuality is true, no annotations
                const { mimeType, data } = dataUrlToBlob(currentImage);
                imagePart = { inlineData: { mimeType, data } };

                prompt = `**AI TASK: IMAGE QUALITY ENHANCEMENT & UPSCALING**

**PERSONA:** You are a master digital image restoration expert.

**CORE MANDATE:**
1.  **Upscale:** Increase the resolution of the provided image to 2K.
2.  **Enhance:** Improve clarity, sharpness, and detail across the entire image. Fix any compression artifacts or blurriness.
3.  **Preserve Content:** DO NOT change the content, composition, subject, or style of the image. This is a technical enhancement, not a creative modification.

**FINAL OUTPUT:**
Return only the final, high-quality, upscaled image.`;
            }


            // 3. API Call
            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: [imagePart, { text: prompt }] },
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
            });
            
            const imageResponsePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
            if (imageResponsePart?.inlineData) {
                const imageUrl = `data:${imageResponsePart.inlineData.mimeType};base64,${imageResponsePart.inlineData.data}`;
                setCurrentImage(imageUrl);
                setAnnotations([]); // Clear annotations on success
            } else {
                 throw new Error(response.text || "The AI failed to return an image.");
            }

        } catch (e) {
            console.error("Error with Magic Edit:", e);
            setError((e as Error).message);
        } finally {
            setIsLoading(false);
        }
    };


    const buildComprehensivePrompt = (edits: Record<string, any>): string => {
        const instructions: string[] = [];

        if (edits.hairstyle) instructions.push(`Change the person's hairstyle to ${edits.hairstyle.style} and the color to ${edits.hairstyle.color}.`);
        if (edits.wardrobe) instructions.push(`Change the clothing to a ${edits.wardrobe.color} ${edits.wardrobe.item}.`);
        if (edits.height) instructions.push(`Adjust the person's height to approximately ${edits.height.height.toFixed(2)} meters.`);
        if (edits.bodyShape) instructions.push(`Modify the person's body shape to be ${edits.bodyShape.shape}.`);
        if (edits.cupSize) instructions.push(`Change the bust to a ${edits.cupSize.size}-cup size.`);
        if (edits.cupShape) instructions.push(`Change the bust shape to ${edits.cupShape.shape}.`);
        if (edits.beard) instructions.push(edits.beard.style === t('beard_CleanShaven') ? 'Remove any facial hair.' : `Add a ${edits.beard.style} with ${Math.round(edits.beard.density * 100)}% density.`);
        if (edits.skin) instructions.push(`Change the skin to have a ${edits.skin.color} tone and a ${edits.skin.effect} effect.`);
        if (edits.pose) instructions.push(`Change the person's pose to ${edits.pose.pose} and their action to ${edits.pose.action}.`);
        if (edits.expression) instructions.push(`Change the facial expression to ${edits.expression.expression} to convey an emotion of ${edits.expression.emotion}.`);
        if (edits.scene) instructions.push(`Change the entire background scene to: "${edits.scene.scene}".`);
        if (edits.environment) {
            const { season, weather, time, intensity } = edits.environment;
            let envString = 'Update the environment:';
            if (season) envString += ` Season should be ${season}.`;
            if (weather) envString += ` Weather should be ${weather}${intensity > 0.5 ? ' (heavy)' : ' (light)'}.`;
            if (time) envString += ` Time of day should be ${time}.`;
            if (envString.length > 22) instructions.push(envString);
        }
        if (edits.ageGender) {
            const { age, gender } = edits.ageGender;
            let ageString = 'Update the person:'
            if (gender) ageString += ` Gender should be ${gender}.`;
            if (age) ageString += ` Apparent age should be around ${age} years old.`
             if (ageString.length > 18) instructions.push(ageString);
        }
        if (edits.composition) instructions.push(`Adjust the camera composition: the viewpoint should be ${edits.composition.view} and use a ${edits.composition.lens}.`);
        if (edits.lighting) instructions.push(`Set the lighting to ${edits.lighting.lighting} and the atmosphere to ${edits.lighting.atmosphere}.`);
        if (edits.fabric) instructions.push(`The main fabric should have a ${edits.fabric.texture} texture and show a ${edits.fabric.effect} effect.`);
        if (edits.disaster) instructions.push(`Introduce a disaster scene into the background: ${edits.disaster.disaster}.`);
        if (edits.race) instructions.push(`Change the person's ethnicity/race to ${edits.race.race}.`);

        const isResizing = !!edits.resize;
        let finalPrompt = "";

        if (isResizing) {
            const resizePreamble = `**PRIMARY OBJECTIVE: OUTPAINT IMAGE**
Your most important task is to perform an outpainting operation on the image.`;

            const resizeInstruction = `
- **New Aspect Ratio:** ${edits.resize.aspectRatio}
- **Action Required:** Redraw and expand the image to fill the new aspect ratio. You must add new, coherent background details to the expanded areas.
- **Critical Rule:** Preserve the original subject and composition. DO NOT crop, stretch, or distort the existing image content. The result should look like the original photo was taken with a wider lens.`;
            
            const otherEdits = instructions.length > 0 
                ? `
**SECONDARY OBJECTIVES:** After successfully outpainting the image, apply the following modifications:
- ${instructions.join('\n- ')}`
                : `
**SECONDARY OBJECTIVES:** None. Make no other changes to the image content.`;

            finalPrompt = `${resizePreamble}\n${resizeInstruction}\n${otherEdits}`;

        } else { // Original logic for non-resizing edits
            if (instructions.length === 0) return '';
            
            const preamble = "You are a precise photo editor. Your only task is to edit the provided image according to the instructions. Keep everything else as identical as possible. **DO NOT** change the person's identity, face, or any other attribute unless it's part of an explicit instruction. Apply changes seamlessly and realistically.";
            
            const instructionText = instructions.length === 1 ? instructions[0] : `- ${instructions.join('\n- ')}`;

            finalPrompt = `${preamble}\n\n${instructionText}`;
        }

        return finalPrompt.trim();
    };

    const handleApply = (tool: string, details: any) => {
        setStagedEdits(prev => ({ ...prev, [tool]: details }));
        setActiveSubModal(null);
    };

    const handleGenerateEdits = async () => {
        if (Object.keys(stagedEdits).length === 0) return;

        setIsLoading(true);
        setError(null);
        
        try {
            const aiClient = await getAiClient();
            if (!aiClient) throw new Error("AI Client not ready");
            
            const parts = [];
            let prompt;

            // Wardrobe matching is now a separate, more powerful modal. This logic is no longer needed here.
            prompt = buildComprehensivePrompt(stagedEdits);
            if (!prompt) {
                setError("Invalid edits specified.");
                setIsLoading(false);
                return;
            }
            const { mimeType, data } = dataUrlToBlob(currentImage);
            parts.push({ inlineData: { mimeType, data } });
            parts.push({ text: prompt });

            const response = await aiClient.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: { parts: parts },
                config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
            });

            const imageResponsePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
            if (imageResponsePart?.inlineData) {
                const base64ImageBytes = imageResponsePart.inlineData.data;
                const imageUrl = `data:${imageResponsePart.inlineData.mimeType};base64,${base64ImageBytes}`;
                setCurrentImage(imageUrl);
                setStagedEdits({});
            } else {
                 const textResponse = response.text;
                 throw new Error(textResponse || "The AI failed to return an image.");
            }

        } catch (e) {
            console.error("Error editing image:", e);
            setError((e as Error).message);
        } finally {
            setIsLoading(false);
        }
    }

    const tools: { id: string; label: TranslationKey; icon: React.ReactNode }[] = [
        { id: 'magicWand', label: 'toolMagicWand', icon: <MagicWandIcon /> },
        { id: 'magicWardrobe', label: 'toolMagicWardrobe', icon: <ShirtIcon /> },
        { id: 'ageGender', label: 'toolAgeGender', icon: <UsersIcon /> },
        { id: 'race', label: 'toolRace', icon: <UsersIcon /> },
        { id: 'hairstyle', label: 'toolHairstyle', icon: <Wand2Icon /> },
        { id: 'wardrobe', label: 'toolWardrobe', icon: <ShirtIcon /> },
        { id: 'height', label: 'toolHeight', icon: <UsersIcon /> },
        { id: 'bodyShape', label: 'toolBodyShape', icon: <UsersIcon /> },
        { id: 'cupSize', label: 'toolCupSize', icon: <UsersIcon /> },
        { id: 'cupShape', label: 'toolCupShape', icon: <UsersIcon /> },
        { id: 'beard', label: 'toolBeard', icon: <UsersIcon /> },
        { id: 'skin', label: 'toolSkin', icon: <UsersIcon /> },
        { id: 'expression', label: 'toolExpression', icon: <UsersIcon /> },
        { id: 'pose', label: 'toolPose', icon: <UsersIcon /> },
        { id: 'composition', label: 'toolComposition', icon: <Wand2Icon /> },
        { id: 'resize', label: 'toolResize', icon: <UploadIcon /> },
        { id: 'lighting', label: 'toolLighting', icon: <SparklesIcon /> },
        { id: 'environment', label: 'toolEnvironment', icon: <MountainIcon /> },
        { id: 'fabric', label: 'toolFabric', icon: <ShirtIcon /> },
        { id: 'scene', label: 'toolScene', icon: <MountainIcon /> },
        { id: 'disaster', label: 'toolDisaster', icon: <MountainIcon /> },
    ];


    return (
        <div className="image-editor-backdrop">
            <div className="image-editor-content">
                <aside className="editor-sidebar">
                    <div className="editor-sidebar-header" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                        <h3>{t('imageEditorTitle')}</h3>
                        <button className="icon-btn" onClick={() => onOpenPromptGenerator(currentImage)} title={t('openPromptGenerator')} disabled={!currentImage}>
                            <SparklesIcon />
                        </button>
                    </div>
                    <div style={{ paddingBottom: '1rem', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                        <input
                            type="file"
                            ref={imageInputRef}
                            onChange={handleFileChange}
                            style={{ display: 'none' }}
                            accept="image/png, image/jpeg, image/webp"
                        />
                        <button 
                            className="editor-tool-button" 
                            onClick={handleUploadClick}
                            disabled={isLoading}
                        >
                            <UploadIcon />
                            {t('uploadReferenceImage')}
                        </button>
                    </div>
                    <div className="editor-tool-list">{tools.map(tool => (
                        <button 
                          key={tool.id} 
                          className={`editor-tool-button ${activeTool === tool.id ? 'active' : ''}`}
                          onClick={() => tool.id === 'magicWand' ? setActiveTool(prev => prev === 'magicWand' ? null : 'magicWand') : setActiveSubModal(tool.id)}
                          disabled={
                            isLoading ||
                            (activeTool === 'magicWand' && tool.id !== 'magicWand') ||
                            (tool.id !== 'magicWardrobe' && !currentImage)
                          }
                        >
                            {tool.icon} {t(tool.label)}
                        </button>
                    ))}</div>

                    {activeTool === 'magicWand' && currentImage && (
                        <MagicEditPanel 
                            annotations={annotations}
                            setAnnotations={setAnnotations}
                            brushSize={brushSize}
                            setBrushSize={setBrushSize}
                            enhanceQuality={enhanceQuality}
                            setEnhanceQuality={setEnhanceQuality}
                            onGenerate={handleGenerateMagicEdit}
                            isLoading={isLoading}
                        />
                    )}

                </aside>
                <main className="editor-main-view">
                    <div className={`editor-image-wrapper ${activeTool === 'magicWand' ? 'masking' : ''}`}>
                         {currentImage ? (
                           <>
                             <img ref={imageRef} src={currentImage} alt="Editable" className="editor-image" />
                             {activeTool === 'magicWand' && (
                                <canvas 
                                    ref={maskCanvasRef} 
                                    className="editor-mask-canvas"
                                    onMouseDown={handleMouseDown}
                                    onMouseMove={handleMouseMove}
                                    onMouseUp={handleMouseUp}
                                    onMouseLeave={handleMouseUp}
                                />
                             )}
                           </>
                         ) : (
                            <div style={{ textAlign: 'center', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                                <UploadIcon />
                                <p>{t('editorPlaceholder')}</p>
                                <button className="btn btn-primary" onClick={handleUploadClick}>
                                    {t('uploadImageButton')}
                                </button>
                            </div>
                         )}
                         {isLoading && (<div className="editor-loading-overlay"><LoadingSpinner /></div>)}
                    </div>
                </main>
                 <div style={{position: 'absolute', top: '1.5rem', right: '1.5rem', zIndex: 20}}><button className="btn btn-secondary" onClick={onClose}>{t('closeButton')}</button></div>
                 
                 {activeTool !== 'magicWand' && (
                    <div style={{position: 'absolute', bottom: '1.5rem', right: '1.5rem', zIndex: 20}}>
                        <button 
                            className="btn btn-primary" 
                            onClick={handleGenerateEdits} 
                            disabled={isLoading || Object.keys(stagedEdits).length === 0 || !currentImage}
                        >
                            {isLoading ? t('generatingButton') : t('generateButton')}
                        </button>
                    </div>
                 )}
            </div>
            
            {activeSubModal === 'hairstyle' && <HairstyleEditor onApply={(details) => handleApply('hairstyle', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'wardrobe' && <WardrobeSelector onApply={(details) => handleApply('wardrobe', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'magicWardrobe' && <MagicWardrobeModal onApplyAndClose={(newImage) => { if (newImage) { setCurrentImage(newImage); } setActiveSubModal(null); }} onClose={() => setActiveSubModal(null)} getAiClient={getAiClient} initialImage={currentImage} />}
            {activeSubModal === 'height' && <HeightEditor onApply={(details) => handleApply('height', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'bodyShape' && <BodyShapeEditor onApply={(details) => handleApply('bodyShape', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'cupSize' && <CupEditor type="size" onApply={(details) => handleApply('cupSize', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'cupShape' && <CupEditor type="shape" onApply={(details) => handleApply('cupShape', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'beard' && <BeardEditor onApply={(details) => handleApply('beard', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'skin' && <SkinEditor onApply={(details) => handleApply('skin', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'pose' && <PoseActionEditor onApply={(details) => handleApply('pose', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'expression' && <ExpressionEmotionEditor onApply={(details) => handleApply('expression', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'scene' && <SceneEditor onApply={(details) => handleApply('scene', details)} onClose={() => setActiveSubModal(null)} getAiClient={getAiClient} />}
            {activeSubModal === 'environment' && <EnvironmentEditor onApply={(details) => handleApply('environment', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'ageGender' && <AgeGenderEditor onApply={(details) => handleApply('ageGender', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'composition' && <CompositionEditor onApply={(details) => handleApply('composition', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'resize' && <ResizeEditor onApply={(details) => handleApply('resize', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'lighting' && <LightingEditor onApply={(details) => handleApply('lighting', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'fabric' && <FabricEditor onApply={(details) => handleApply('fabric', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'disaster' && <DisasterEditor onApply={(details) => handleApply('disaster', details)} onClose={() => setActiveSubModal(null)} />}
            {activeSubModal === 'race' && <RaceEditor onApply={(details) => handleApply('race', details)} onClose={() => setActiveSubModal(null)} />}

        </div>
    );
};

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

const ToggleSwitch = ({ label, checked, onChange }) => (
    <div className="lock-toggle-container">
        <label className="lock-toggle-label" htmlFor={`toggle-${label}`}>{label}</label>
        <label className="lock-toggle-switch">
            <input id={`toggle-${label}`} type="checkbox" checked={checked} onChange={onChange} />
            <span className="lock-toggle-slider"></span>
        </label>
    </div>
);


const MagicEditPanel = ({ annotations, setAnnotations, brushSize, setBrushSize, enhanceQuality, setEnhanceQuality, onGenerate, isLoading }) => {
    const { t } = useLanguage();
    
    const updateAnnotation = (id, updates) => {
        setAnnotations(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
    };

    const deleteAnnotation = (id) => {
        setAnnotations(prev => prev.filter(a => a.id !== id));
    };

    const hasActiveAnnotations = annotations.some(a => a.prompt.trim() && !a.locked);

    return (
        <div className="magic-edit-panel">
            <div className="magic-edit-header">
                <h4>{t('magicEditTitle')}</h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                     {annotations.length > 0 &&
                        <button
                            className="btn btn-secondary"
                            onClick={() => setAnnotations([])}
                            style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}
                        >
                            {t('clearAllButton')}
                        </button>
                    }
                    <button 
                        className="btn btn-primary"
                        onClick={onGenerate}
                        disabled={isLoading || (!hasActiveAnnotations && !enhanceQuality)}
                        style={{padding: '0.5rem 1rem', fontSize: '0.875rem'}}
                    >
                        {isLoading ? t('generatingButton') : t('generateButton')}
                    </button>
                </div>
            </div>
            <div className="magic-edit-controls">
                <div className="slider-container">
                    <div className="slider-header">
                        <label className="slider-label">{t('magicEditBrushSize')}</label>
                        <span className="slider-value">{brushSize}px</span>
                    </div>
                    <input type="range" min="5" max="100" value={brushSize} onChange={e => setBrushSize(parseInt(e.target.value, 10))} />
                </div>
                <ToggleSwitch label={t('magicEditEnhanceQuality')} checked={enhanceQuality} onChange={e => setEnhanceQuality(e.target.checked)} />
            </div>

            <div className="magic-edit-annotations">
                {annotations.map((anno, index) => (
                    <div key={anno.id} className={`annotation-item ${anno.locked ? 'locked' : ''}`}>
                        <div className="annotation-header">
                            <div className="annotation-color-swatch" style={{ backgroundColor: anno.color.hex }}></div>
                            <input 
                                type="text"
                                className="input-field"
                                placeholder={t('magicEditAnnotationNamePlaceholder')}
                                value={anno.name}
                                onChange={e => updateAnnotation(anno.id, { name: e.target.value })}
                            />
                            <div className="annotation-controls">
                                <button className="icon-btn" title={t('locked')} onClick={() => updateAnnotation(anno.id, { locked: !anno.locked })}>
                                    <LockIcon />
                                </button>
                                <button className="icon-btn" title={t('deleteButton')} onClick={() => deleteAnnotation(anno.id)}>
                                    <TrashIcon />
                                </button>
                            </div>
                        </div>
                        <textarea
                           className="textarea-field"
                           placeholder={t('magicEditAnnotationPromptPlaceholder')}
                           value={anno.prompt}
                           onChange={e => updateAnnotation(anno.id, { prompt: e.target.value })}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
};