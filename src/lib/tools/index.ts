/**
 * Registers every tool with the engine. Importing this module is what makes
 * all tools discoverable via allTools()/getTool().
 *
 * Order here also controls the order tools appear within their category.
 */
import './defs/pdf/basic';
import './defs/pdf/more';
import './defs/pdf/extras';
import './defs/image/index';
import './defs/image/gif';
import './defs/video/index';
import './defs/audio/index';
import './defs/document/index';
import './defs/data/index';
import './defs/data/spreadsheets';
import './defs/archive/index';
import './defs/utility/index';
import './defs/utility/extras';
import './defs/utility/text-extra';
import './defs/utility/aliases';
import './defs/security/index';
import './defs/security/extras';
import './defs/font/index';
import './defs/design/index';
import './defs/webdev/index';
import './defs/spreadsheet/extra';
import './defs/ebook/extra';
import './defs/image/extra';
import './defs/security/verify';
import './defs/utility/calc';
import './defs/document/extra';
import './defs/ai/index';
import './defs/data/validate';
import './defs/pdf/images';
import './defs/webdev/extra';
import './defs/social/extra';
import './defs/image/upscale';
import './defs/calculator/index';
import './defs/health/index';
import './defs/text/index';
import './defs/converter/index';
import './defs/generator/index';
import './defs/audio/extra';
import './defs/image/more';
import './defs/extra/index';

export { allTools, getTool, toolsByCategory, CATEGORIES, categoryOf, defineTool } from './engine';
export type { ToolDef, ToolContext, ToolOutput, Artifact, OptionDef, FaqItem, CategoryId } from './types';
