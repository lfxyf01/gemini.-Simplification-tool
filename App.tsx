import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  AIConceptFinderPanel,
  AICharacterGeneratorPanel,
  StyleSelectorPanel,
  ReferenceImagePanel,
  RealisticCosplayPanel,
  DreamTypewriterModal,
  MainPromptPanel,
  DynamicPresetsPanel,
  ImageResultPanel,
  ImageModal,
  PromptGeneratorModal,
  PromptEnhancerModal,
  StyleSelectorModal,
  FrameDistillationModal,
  VideoMasterModal,
  ReferenceMasterModal,
  JsonGeneratorModal
} from './components/Panels';
import { ImageEditorModal } from './components/ImageEditor';
import { RealisticCosplayModal } from './components/CosplayBooth';
import { useLanguage } from './context/LanguageContext';
import { styleKeys } from './data/styles';
import { GoogleGenAI, Modality } from '@google/genai';
import { TranslationKey } from './data/translations';
import { GeneratedPreset } from './types';

type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';

const dataUrlToBlob = (dataUrl: string) => {
    const parts = dataUrl.split(',');
    const mimeType = parts[0].match(/:(.*?);/)?.[1];
    const base64Data = parts[1];
    return { mimeType, data: base64Data };
};

const App: React.FC = () => {
  const { t, language, setLanguage } = useLanguage();
  const aiClientRef = useRef<GoogleGenAI | null>(null);
  const [aiClientError, setAiClientError] = useState<string | null>(null);

  // State for panels
  const [topic, setTopic] = useState('');
  const [numConcepts, setNumConcepts] = useState(3);
  const [character, setCharacter] = useState('');
  const [numVersions, setNumVersions] = useState(3);
  const [selectedStyle, setSelectedStyle] = useState<string>(styleKeys[0]);
  const [mainPrompt, setMainPrompt] = useState('');
  
  const [customStyles, setCustomStyles] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('ai-cosplay-custom-styles');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('ai-cosplay-custom-styles', JSON.stringify(customStyles));
  }, [customStyles]);


  // Reference Image State
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [useRefForBodyShape, setUseRefForBodyShape] = useState(false);
  const [useRefForClothing, setUseRefForClothing] = useState(false);
  const [useRefForFace, setUseRefForFace] = useState(false);
  const [useRefForComposition, setUseRefForComposition] = useState(false);
  const [useRefForPose, setUseRefForPose] = useState(false);
  const [useRefForExpression, setUseRefForExpression] = useState(false);
  const [useCosplayMode, setUseCosplayMode] = useState(false);
  const [genderOverride, setGenderOverride] = useState('same');

  // Dynamic Presets State
  const [generatedPresets, setGeneratedPresets] = useState<GeneratedPreset[] | null>(null);
  const [isGeneratingPresets, setIsGeneratingPresets] = useState(false);
  const [presetsError, setPresetsError] = useState<string | null>(null);

  // Image Generation State
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageResult, setImageResult] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');

  // Modal State
  const [isViewerModalOpen, setIsViewerModalOpen] = useState(false);
  const [isPromptGeneratorOpen, setIsPromptGeneratorOpen] = useState(false);
  const [isPromptEnhancerOpen, setIsPromptEnhancerOpen] = useState(false);
  const [promptGeneratorInitialImage, setPromptGeneratorInitialImage] = useState<string | null>(null);
  const [isEditorModalOpen, setIsEditorModalOpen] = useState(false);
  const [imageToEdit, setImageToEdit] = useState<string | null>(null);
  const [isStyleModalOpen, setIsStyleModalOpen] = useState(false);
  const [isRealisticCosplayModalOpen, setIsRealisticCosplayModalOpen] = useState(false);
  const [isDreamTypewriterModalOpen, setIsDreamTypewriterModalOpen] = useState(false);
  const [isFrameDistillationModalOpen, setIsFrameDistillationModalOpen] = useState(false);
  const [isVideoMasterModalOpen, setIsVideoMasterModalOpen] = useState(false);
  const [isReferenceMasterModalOpen, setIsReferenceMasterModalOpen] = useState(false);
  const [isJsonGeneratorModalOpen, setIsJsonGeneratorModalOpen] = useState(false);

  // AI Client Initialization
  useEffect(() => {
    try {
      if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set.");
      }
      aiClientRef.current = new GoogleGenAI({ apiKey: process.env.API_KEY });
    } catch (error) {
      console.error("AI Client Initialization Error:", error);
      setAiClientError((error as Error).message);
    }
  }, []);
  
  const getAiClient = useCallback(async () => {
    return aiClientRef.current;
  }, []);

  const handleGeneratePresets = async () => {
    if (!mainPrompt || isGeneratingPresets) return;

    setIsGeneratingPresets(true);
    setPresetsError(null);
    setGeneratedPresets(null);

    try {
      const genAI = await getAiClient();
      if (!genAI) {
        throw new Error("AI Client not available.");
      }
      const { Type } = await import('@google/genai');
      
      const promptLang = language === 'zh' 
        ? `根据以下核心提示，生成8个不同类别的具体、详细的选项，用于增强图像效果。核心提示是：“${mainPrompt}”。类别应多样化，例如“灯光”、“相机角度”、“艺术风格”、“角色情感”、“服装细节”、“背景元素”、“构图”、“调色板”、“镜头类型”、“胶片类型”等。为每个类别提供4-6个富有想象力的相关选项。`
        : `Based on the following prompt, generate 8 diverse and creative categories of specific, detailed options that can be used to enhance the image. The prompt is: "${mainPrompt}". Categories should be varied, such as "Lighting", "Camera Angle", "Artist Style", "Character Emotion", "Clothing Details", "Background Elements", "Composition", "Color Palette", "Lens Type", "Film Stock", etc. For each category, provide 4-6 highly specific and imaginative options.`;

      const response = await genAI.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: promptLang,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    presets: {
                        type: Type.ARRAY,
                        description: "An array of preset categories.",
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                category: {
                                    type: Type.STRING,
                                    description: "The name of the preset category (e.g., 'Lighting', 'Pose')."
                                },
                                options: {
                                    type: Type.ARRAY,
                                    description: "A list of specific options for this category.",
                                    items: { type: Type.STRING }
                                }
                            },
                            required: ["category", "options"]
                        }
                    }
                },
                required: ["presets"]
            }
        }
      });
      
      const result = JSON.parse(response.text);
      setGeneratedPresets(result.presets || []);

    } catch (error) {
      console.error("Error generating presets:", error);
      setPresetsError((error as Error).message || 'Failed to generate presets.');
    } finally {
      setIsGeneratingPresets(false);
    }
  };
  
  const getStyleInstruction = (styleKey: string, mainPromptText: string) => {
    const styleName = styleKeys.includes(styleKey as TranslationKey) ? t(styleKey as TranslationKey) : styleKey;

    switch (styleKey) {
        case 'style_vfx_3d_render':
            return `
**STYLE GUIDE: VFX 3D RENDER (UNREAL ENGINE 5 LEVEL)**
You are to simulate a complete 3D production pipeline.
1.  **GEOMETRIC RECONSTRUCTION:** Analyze the 2D input image to infer precise 3D geometry, volume, and anatomy of the subject. Reconstruct the subject with high-polygon detail, as if it were a professionally sculpted 3D model.
2.  **PBR MATERIAL WORKFLOW:** Apply a full Physically-Based Rendering (PBR) material system. Skin must have accurate subsurface scattering. Metals must have realistic conductivity and reflections. Fabrics must have detailed micro-textures and normal maps.
3.  **CINEMATIC LIGHTING:** Simulate a professional studio or environmental lighting setup. Use path-traced global illumination, soft shadows from area lights, and physically accurate HDR-based lighting.
4.  **FINAL RENDER:** The output must be a 4K, photorealistic render. It should look like a still frame from a high-budget CGI film, not a stylized 2D image.
`;
        case 'style_face_swap_cosplay':
            return `
**STYLE GUIDE: FACE-SWAP COSPLAY**
1.  **FACE ANALYSIS:** Analyze the reference image to perfectly capture the subject's facial features, identity, and skin tone.
2.  **COSTUME INTEGRATION:** Based on the creative theme "${mainPromptText || 'a fantasy character'}", create a detailed, high-quality costume.
3.  **SEAMLESS MERGE:** Perfectly blend the subject's real face onto the costumed body. The lighting on the face must match the lighting on the costume and background. The result should be a believable photograph.
`;
        case 'style_photorealistic_cosplay':
            return `
**STYLE GUIDE: PHOTOREALISTIC COSPLAY**
1.  **SUBJECT REALISM:** The subject from the reference image must be rendered with absolute photorealism. Maintain their identity. Skin must have visible pores and texture.
2.  **COSTUME & MATERIAL ACCURACY:** The costume, based on the theme "${mainPromptText || 'a detailed character'}", must have physically accurate materials. Metal should gleam, leather should appear worn, and cloth should have a visible weave.
3.  **PRO-LEVEL PHOTOGRAPHY:** The final image must look like a professional photoshoot. Simulate a medium-format camera (like a Hasselblad) with a shallow depth of field (f/1.8) and sharp focus on the eyes. Use studio-quality lighting (like ARRI Skypanels) to create dramatic, flattering light.
`;
        case 'style_japanese_photography':
            return `
**STYLE GUIDE: JAPANESE PHOTOGRAPHY AESTHETIC**
This is a post-processing and color grading task. Re-render the subject and scene from the reference image with the following aesthetic:
1.  **COLOR & TONE:** Grade the colors to be low-saturation and high-brightness. Introduce a clean, airy feel, often with a slight cyan or blue tint in the highlights. The image should feel serene and calm.
2.  **LIGHTING:** Re-light the scene to use soft, diffused natural light. Emphasize backlighting to create a gentle glow on hair and shoulders. Contrast must be low and shadows soft.
`;
        case 'style_american_photography':
            return `
**STYLE GUIDE: AMERICAN COMMERCIAL PHOTOGRAPHY**
This is a post-processing and lighting task. Re-render the subject and scene from the reference image with the following aesthetic:
1.  **COLOR & TONE:** Grade the colors to be high-saturation and high-contrast. Make the colors pop and feel vibrant and energetic.
2.  **LIGHTING:** Re-light the scene with dramatic, professional lighting. Use hard light sources to create defined shadows and highlight the subject's contours. The goal is a confident, high-impact look suitable for a magazine cover or actor's headshot.
`;
        default:
            return `
**STYLE GUIDE: ${styleName}**
Apply the artistic style of "${styleName}" to the subject from the reference image.
`;
    }
};


  const handleGenerateImage = async () => {
    if (isGeneratingImage || (!mainPrompt && !referenceImage)) return;
    
    setIsGeneratingImage(true);
    setImageResult(null);
    setImageError(null);

    try {
        const genAI = await getAiClient();
        if (!genAI) {
            throw new Error("AI Client not available.");
        }
        
        if (referenceImage) {
            // --- IMAGE EDITING LOGIC ---
            const { mimeType, data } = dataUrlToBlob(referenceImage);
            if (!mimeType || !data) {
                throw new Error("Invalid reference image format.");
            }

            const imagePart = {
                inlineData: { mimeType, data },
            };
            
            let textPrompt = `**AI TASK: ADVANCED IMAGE TRANSFORMATION**\n\n`;
            textPrompt += `**PERSONA:** You are a world-class VFX artist and digital image expert. Your task is to perform a high-fidelity transformation on the provided input image.\n\n`;
            textPrompt += `**INPUT:** An image containing a person.\n\n`;
            textPrompt += `**PRIMARY OBJECTIVE:** You must transform the subject (the person) in the input image into a new, visibly different output image according to the strict Style Guide and Rules below.\n\n`;

            const rules = [];
            rules.push('**ABSOLUTELY DO NOT** return the original, unchanged image. A significant, obvious transformation is required.');
            rules.push('**STYLE PRIORITY:** The "STYLE GUIDE" is the definitive instruction for the image\'s aesthetic. You MUST ignore any conflicting style instructions from the "CREATIVE THEME".');
            if (useRefForFace) rules.push('You **MUST** retain the core facial features and identity of the person in the input image.');
            if (useRefForBodyShape) rules.push('You **MUST** retain the body shape of the person.');
            if (useRefForPose) rules.push('You **MUST** retain the pose of the person.');
            if (useRefForExpression) rules.push('You **MUST** retain the facial expression of the person.');
            if (useRefForClothing) rules.push('Use the clothing from the input image as a *base*, but transform its style as required by the theme.');
            if (useRefForComposition) rules.push('You **MUST** maintain the overall camera angle and composition of the original shot.');
            if (useCosplayMode) rules.push('The subject must be depicted in a cosplay outfit. The creative theme for the cosplay is described in the text prompt below.');
            if (genderOverride !== 'same') rules.push(`The final character's gender representation **MUST** be ${genderOverride}.`);
            
            if(rules.length > 0) {
                textPrompt += `**CRITICAL RULES (NON-NEGOTIABLE):**\n- ${rules.join('\n- ')}\n\n`;
            }

            const styleInstruction = getStyleInstruction(selectedStyle, mainPrompt);
            textPrompt += `${styleInstruction}\n\n`;

            if (mainPrompt) {
                textPrompt += `**CREATIVE THEME / ADDITIONAL DETAILS:**\n- Use the following text to guide the creative aspects of the transformation (e.g., character design, background elements, mood): "${mainPrompt}".`;
            }

            const response = await genAI.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: {
                    parts: [imagePart, { text: textPrompt }]
                },
                config: {
                    responseModalities: [Modality.IMAGE, Modality.TEXT],
                },
            });

            const imageResponsePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
            if (imageResponsePart?.inlineData) {
                const base64ImageBytes = imageResponsePart.inlineData.data;
                const imageUrl = `data:${imageResponsePart.inlineData.mimeType};base64,${base64ImageBytes}`;
                setImageResult(imageUrl);
            } else {
                const textResponse = response.text;
                const refusalReason = textResponse ? `AI Reason: "${textResponse}"` : "The AI did not return an image and gave no reason. It might be due to a safety policy violation or an inability to fulfill the complex request.";
                throw new Error(refusalReason);
            }

        } else {
            // --- TEXT-TO-IMAGE LOGIC ---
            const styleInstruction = getStyleInstruction(selectedStyle, mainPrompt);
            const finalPrompt = `
**AI TASK:** Generate a high-quality image following these specific instructions.

**STYLE DIRECTIVE (Absolute Priority):**
You MUST generate the image in the following artistic style. This directive overrides any style-related keywords found in the creative theme below.
${styleInstruction}

**CREATIVE THEME (Content and Subject):**
Use the following description for the subject, setting, and details of the image. Do NOT use it to determine the artistic style.
${mainPrompt}
`;

            const response = await genAI.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt: finalPrompt,
                config: {
                    numberOfImages: 1,
                    aspectRatio: aspectRatio,
                    outputMimeType: 'image/png'
                }
            });

            const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
            const imageUrl = `data:image/png;base64,${base64ImageBytes}`;
            setImageResult(imageUrl);
        }

    } catch(error) {
        console.error("Error generating image:", error);
        setImageError((error as Error).message || 'Failed to generate image.');
    } finally {
        setIsGeneratingImage(false);
    }
  };


  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'zh' : 'en');
  };

  const handleApplyGeneratedPrompt = (prompt: string) => {
    setMainPrompt(prompt);
    setIsPromptGeneratorOpen(false);
    setIsPromptEnhancerOpen(false);
  };

  const handleOpenEditor = (imageUrl: string) => {
    setImageToEdit(imageUrl);
    setIsViewerModalOpen(false);
    setIsEditorModalOpen(true);
  }
  
  const handleOpenPromptGeneratorWithImage = () => {
    const imageForPrompting = imageResult || referenceImage;
    if (imageForPrompting) {
      setPromptGeneratorInitialImage(imageForPrompting);
      setIsPromptGeneratorOpen(true);
    }
  };

  const handleUseFrameForInspiration = (imageUrl: string) => {
    setPromptGeneratorInitialImage(imageUrl);
    setIsFrameDistillationModalOpen(false);
    setIsPromptGeneratorOpen(true);
  };

  const getStyleDisplayName = (style: string): string => {
    return styleKeys.includes(style as TranslationKey) ? t(style as TranslationKey) : style;
  };

  if (aiClientError) {
    return (
        <div className="error-container" style={{display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '2rem'}}>
            <div className="error-card" style={{backgroundColor: 'var(--panel-bg-color)', padding: '2rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)', maxWidth: '500px'}}>
                <h2 style={{marginBottom: '1rem'}}>{t('aiInitializationErrorTitle')}</h2>
                <p style={{color: 'var(--text-secondary)'}}>{t('aiInitializationErrorText', { error: aiClientError })}</p>
            </div>
        </div>
    );
  }

  return (
    <>
      <div className="app-header-wrapper">
        <header className="app-header">
          <h1 className="app-title">{t('appTitle')}</h1>
          <button onClick={toggleLanguage} className="btn btn-tertiary language-switcher">
            {t('languageSwitcher')}
          </button>
        </header>
      </div>
      
      <main className="app-container">
        <div className="left-column">
          <AIConceptFinderPanel
            topic={topic}
            setTopic={setTopic}
            numConcepts={numConcepts}
            setNumConcepts={setNumConcepts}
            mainPrompt={mainPrompt}
            setMainPrompt={setMainPrompt}
            getAiClient={getAiClient}
          />
          <AICharacterGeneratorPanel
            character={character}
            setCharacter={setCharacter}
            numVersions={numVersions}
            setNumVersions={setNumVersions}
            mainPrompt={mainPrompt}
            setMainPrompt={setMainPrompt}
            getAiClient={getAiClient}
          />
          <StyleSelectorPanel
            selectedStyleDisplayName={getStyleDisplayName(selectedStyle)}
            onOpenModal={() => setIsStyleModalOpen(true)}
          />
          <ReferenceImagePanel
            referenceImage={referenceImage}
            setReferenceImage={setReferenceImage}
            useRefForBodyShape={useRefForBodyShape}
            setUseRefForBodyShape={setUseRefForBodyShape}
            useRefForClothing={useRefForClothing}
            setUseRefForClothing={setUseRefForClothing}
            useRefForFace={useRefForFace}
            setUseRefForFace={setUseRefForFace}
            useRefForComposition={useRefForComposition}
            setUseRefForComposition={setUseRefForComposition}
            useRefForPose={useRefForPose}
            setUseRefForPose={setUseRefForPose}
            useRefForExpression={useRefForExpression}
            setUseRefForExpression={setUseRefForExpression}
            useCosplayMode={useCosplayMode}
            setUseRefForCosplayMode={setUseCosplayMode}
            genderOverride={genderOverride}
            setGenderOverride={setGenderOverride}
          />
          <RealisticCosplayPanel 
            onOpenRealisticCosplay={() => setIsRealisticCosplayModalOpen(true)}
          />
        </div>
        <div className="center-column">
          <MainPromptPanel
            mainPrompt={mainPrompt}
            setMainPrompt={setMainPrompt}
            onGenerateImage={handleGenerateImage}
            isGenerating={isGeneratingImage}
            onGeneratePresets={handleGeneratePresets}
            isGeneratingPresets={isGeneratingPresets}
            referenceImage={referenceImage}
            onOpenPromptGenerator={() => {
                setPromptGeneratorInitialImage(null);
                setIsPromptGeneratorOpen(true);
            }}
            onOpenEditorDirectly={() => {
                setImageToEdit(null);
                setIsEditorModalOpen(true);
            }}
            onOpenFrameDistillation={() => setIsFrameDistillationModalOpen(true)}
            onOpenVideoMaster={() => setIsVideoMasterModalOpen(true)}
            onOpenDreamTypewriter={() => setIsDreamTypewriterModalOpen(true)}
            onOpenReferenceMaster={() => setIsReferenceMasterModalOpen(true)}
            onOpenPromptGeneratorWithImage={handleOpenPromptGeneratorWithImage}
            onOpenJsonGenerator={() => setIsJsonGeneratorModalOpen(true)}
            isImageReadyForInspiration={!!(imageResult || referenceImage)}
          />
          {generatedPresets && (
            <DynamicPresetsPanel
              presets={generatedPresets}
              isLoading={isGeneratingPresets}
              mainPrompt={mainPrompt}
              setMainPrompt={setMainPrompt}
              getAiClient={getAiClient}
              error={presetsError}
              onClear={() => {
                setGeneratedPresets(null);
                setPresetsError(null);
              }}
            />
          )}
        </div>
        <div className="right-column">
          <ImageResultPanel
            image={imageResult}
            isLoading={isGeneratingImage}
            error={imageError}
            onImageClick={() => imageResult && setIsViewerModalOpen(true)}
            aspectRatio={aspectRatio}
            setAspectRatio={setAspectRatio}
          />
        </div>
      </main>

      {isViewerModalOpen && imageResult && (
        <ImageModal
            imageUrl={imageResult}
            onClose={() => setIsViewerModalOpen(false)}
            onEdit={() => handleOpenEditor(imageResult)}
            onOpenPromptGenerator={() => {
                setPromptGeneratorInitialImage(imageResult);
                setIsViewerModalOpen(false);
                setIsPromptGeneratorOpen(true);
            }}
            onOpenPromptEnhancer={() => {
                setIsViewerModalOpen(false);
                setIsPromptEnhancerOpen(true);
            }}
        />
      )}

      {isPromptGeneratorOpen && (
        <PromptGeneratorModal 
          onClose={() => setIsPromptGeneratorOpen(false)}
          onApply={handleApplyGeneratedPrompt}
          getAiClient={getAiClient}
          initialReferenceImage={promptGeneratorInitialImage}
        />
      )}

      {isJsonGeneratorModalOpen && (
        <JsonGeneratorModal
            isOpen={isJsonGeneratorModalOpen}
            onClose={() => setIsJsonGeneratorModalOpen(false)}
            getAiClient={getAiClient}
        />
       )}

      {isPromptEnhancerOpen && (
        <PromptEnhancerModal
            isOpen={isPromptEnhancerOpen}
            onClose={() => setIsPromptEnhancerOpen(false)}
            onApply={handleApplyGeneratedPrompt}
            initialPrompt={mainPrompt}
        />
      )}

      {isEditorModalOpen && (
        <ImageEditorModal
            initialImage={imageToEdit}
            onClose={() => {
                setIsEditorModalOpen(false);
                setImageResult(imageToEdit); // Update the main result panel with the last edited image
                setImageToEdit(null);
            }}
            getAiClient={getAiClient}
            onImageUpdate={(newImage) => setImageToEdit(newImage)}
            onOpenPromptGenerator={(imageForPrompting: string | null) => {
                if (imageForPrompting) {
                    setPromptGeneratorInitialImage(imageForPrompting);
                    setIsPromptGeneratorOpen(true);
                }
            }}
        />
      )}
      
      {isRealisticCosplayModalOpen && (
        <RealisticCosplayModal
          onClose={() => setIsRealisticCosplayModalOpen(false)}
          getAiClient={getAiClient}
          onGenerationComplete={(newImage) => {
            setIsRealisticCosplayModalOpen(false);
            setImageResult(newImage);
          }}
        />
      )}

      {isStyleModalOpen && (
        <StyleSelectorModal
          isOpen={isStyleModalOpen}
          onClose={() => setIsStyleModalOpen(false)}
          styles={styleKeys}
          customStyles={customStyles}
          selectedStyle={selectedStyle}
          setSelectedStyle={setSelectedStyle}
          setCustomStyles={setCustomStyles}
        />
      )}

      {isDreamTypewriterModalOpen && (
        <DreamTypewriterModal
          onClose={() => setIsDreamTypewriterModalOpen(false)}
          getAiClient={getAiClient}
          mainPrompt={mainPrompt}
          setMainPrompt={setMainPrompt}
        />
      )}
      
      {isFrameDistillationModalOpen && (
        <FrameDistillationModal
            isOpen={isFrameDistillationModalOpen}
            onClose={() => setIsFrameDistillationModalOpen(false)}
            getAiClient={getAiClient}
            onUseFrameForInspiration={handleUseFrameForInspiration}
        />
      )}

      {isVideoMasterModalOpen && (
        <VideoMasterModal
            isOpen={isVideoMasterModalOpen}
            onClose={() => setIsVideoMasterModalOpen(false)}
            getAiClient={getAiClient}
        />
      )}

      {isReferenceMasterModalOpen && (
        <ReferenceMasterModal
          isOpen={isReferenceMasterModalOpen}
          onClose={() => setIsReferenceMasterModalOpen(false)}
          getAiClient={getAiClient}
          onGenerationComplete={(newImage) => {
              setIsReferenceMasterModalOpen(false);
              setImageResult(newImage);
          }}
        />
      )}
    </>
  );
};

export default App;