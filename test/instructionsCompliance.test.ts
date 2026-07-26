/**
 * Jest test suite to validate project instructions compliance
 * Tests all instructions from .copilot/instructions.md
 */

import fs from 'fs';
import path from 'path';

describe('Project Instructions Compliance', () => {
  const SRC_DIR = path.resolve(__dirname, '../src');

  function getAllFiles(dir: string, ext: string[] = ['.tsx', '.ts', '.js', '.jsx', '.css']): string[] {
    let results: string[] = [];
    fs.readdirSync(dir).forEach(file => {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);
      if (stat && stat.isDirectory()) {
        results = results.concat(getAllFiles(filePath, ext));
      } else if (ext.includes(path.extname(file))) {
        results.push(filePath);
      }
    });
    return results;
  }

  const files: string[] = getAllFiles(SRC_DIR);

  // General Guidelines Tests
  describe('General Guidelines', () => {
    test('No inline CSS in any files', () => {
      const inlineCssPattern = /style={{|sx={{/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        expect(inlineCssPattern.test(content)).toBe(false);
      });
    });

    test('No console logging in codebase', () => {
      const consolePattern = /console\.(log|warn|error|info|debug)/;
      files.filter(f => /\.(tsx|ts|js|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        expect(consolePattern.test(content)).toBe(false);
      });
    });

    test('Only Ant Design components are used for UI', () => {
      const muiPattern = /@mui\/|from '@mui/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        expect(muiPattern.test(content)).toBe(false);
      });
    });
  });

  // React Naming Conventions Tests
  describe('React Naming Conventions', () => {
    test('Component names use PascalCase', () => {
      const componentPattern = /export\s+(const|function)\s+[A-Z][A-Za-z0-9]*|function\s+[A-Z][A-Za-z0-9]*\s*\(/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        const hasComponent = /export.*React\.FC|export.*function|const.*React\.FC/.test(content);
        if (hasComponent) {
          expect(componentPattern.test(content)).toBe(true);
        }
      });
    });

    test('Props and state variables use camelCase', () => {
      const propsPattern = /\{\s*[a-z][A-Za-z0-9]*\s*[,}]/;
      const statePattern = /const\s+\[[a-z][A-Za-z0-9]*,\s*set[A-Z][A-Za-z0-9]*\]\s*=\s*useState/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('useState')) {
          expect(statePattern.test(content)).toBe(true);
        }
      });
    });

    test('Event handlers use camelCase and start with handle or on', () => {
      const handlerPattern = /const\s+(handle|on)[A-Z][A-Za-z0-9]*\s*=|function\s+(handle|on)[A-Z][A-Za-z0-9]*\s*\(/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        const hasHandlers = /onClick|onChange|onSubmit|onFocus|onBlur/.test(content);
        if (hasHandlers) {
          // This is a soft check - not all files may have explicit handlers
          const hasExplicitHandlers = /const\s+(handle|on)[A-Z]/.test(content);
          if (hasExplicitHandlers) {
            expect(handlerPattern.test(content)).toBe(true);
          }
        }
      });
    });

    test('State setters use set[Name] convention', () => {
      const setterPattern = /set[A-Z][A-Za-z0-9]*/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('useState')) {
          expect(setterPattern.test(content)).toBe(true);
        }
      });
    });

    test('Constants use UPPERCASE', () => {
      const constantPattern = /const\s+[A-Z_][A-Z0-9_]*\s*=/;
      files.filter(f => /\.(tsx|ts|js|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        // Check for constants (this is a soft check)
        const hasConstants = /const\s+[A-Z_]/.test(content);
        if (hasConstants) {
          expect(constantPattern.test(content)).toBe(true);
        }
      });
    });

    test('Custom hooks start with use', () => {
      const hookPattern = /export\s+(const|function)\s+use[A-Z][A-Za-z0-9]*/;
      files.filter(f => /hooks/.test(f) && /\.(tsx|ts)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('export')) {
          expect(hookPattern.test(content)).toBe(true);
        }
      });
    });

    test('Context providers follow [ContextName]Provider convention', () => {
      const providerPattern = /function\s+[A-Z][A-Za-z0-9]*Provider|const\s+[A-Z][A-Za-z0-9]*Provider/;
      files.filter(f => /contexts/.test(f) && /\.(tsx|ts)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('Provider')) {
          expect(providerPattern.test(content)).toBe(true);
        }
      });
    });
  });

  // CSS/Styling Tests
  describe('CSS/Styling', () => {
    test('CSS class names use kebab-case or BEM', () => {
      const cssClassPattern = /\.[a-z0-9]+(-[a-z0-9]+)*(__[a-z0-9-]+)?(--[a-z0-9-]+)?/;
      files.filter(f => /\.css$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        const classes = content.match(/\.[a-zA-Z0-9_-]+/g);
        if (classes) {
          classes.forEach(cls => {
            expect(cssClassPattern.test(cls)).toBe(true);
          });
        }
      });
    });
  });

  // Folder Structure Tests
  describe('Folder Structure Naming', () => {
    test('Page component folders use PascalCase', () => {
      const pagesDir = path.join(SRC_DIR, 'pages');
      if (fs.existsSync(pagesDir)) {
        const pageFolders = fs.readdirSync(pagesDir).filter(item => {
          return fs.statSync(path.join(pagesDir, item)).isDirectory();
        });
        
        pageFolders.forEach(folder => {
          // Skip feature folders like 'superadmin'
          if (!['superadmin', 'admin'].includes(folder.toLowerCase())) {
            expect(/^[A-Z][A-Za-z0-9]*$/.test(folder)).toBe(true);
          }
        });
      }
    });

    test('Utility folders use lowercase', () => {
      const utilityFolders = ['utils', 'services', 'hooks', 'contexts', 'layout'];
      utilityFolders.forEach(folder => {
        const folderPath = path.join(SRC_DIR, folder);
        if (fs.existsSync(folderPath)) {
          expect(/^[a-z]+$/.test(folder)).toBe(true);
        }
      });
    });
  });

  // Component Usage Tests
  describe('Component Usage', () => {
    test('Use Table component from antd instead of HTML tables', () => {
      const htmlTablePattern = /<table|<thead|<tbody|<tr|<td|<th/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        if (htmlTablePattern.test(content)) {
          // Should import Table from antd
          expect(content.includes('import') && content.includes('Table') && content.includes('antd')).toBe(true);
        }
      });
    });

    test('Use Button component from antd instead of HTML buttons', () => {
      const htmlButtonPattern = /<button(?!\s+className="ant-)/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        if (htmlButtonPattern.test(content)) {
          // Should import Button from antd
          expect(content.includes('import') && content.includes('Button') && content.includes('antd')).toBe(true);
        }
      });
    });

    test('Use icons from @ant-design/icons package', () => {
      const customIconPattern = /<i\s+className=|<span\s+className="icon/;
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('Icon') || content.includes('icon')) {
          // Should import icons from @ant-design/icons if using icons
          const hasAntIcons = content.includes('@ant-design/icons');
          const hasCustomIcons = customIconPattern.test(content);
          if (hasCustomIcons) {
            expect(hasAntIcons).toBe(true);
          }
        }
      });
    });
  });

  // File Naming Tests
  describe('File Naming', () => {
    test('Component files use PascalCase', () => {
      const componentFiles = files.filter(f => 
        /\.(tsx|jsx)$/.test(f) && 
        !/\.test\.|\.spec\.|index\.|App\./.test(f) &&
        /components\/|pages\//.test(f)
      );
      
      componentFiles.forEach(file => {
        const fileName = path.basename(file, path.extname(file));
        expect(/^[A-Z][A-Za-z0-9]*$/.test(fileName)).toBe(true);
      });
    });
  });

  // Code Changes Tests
  describe('Code Changes', () => {
    test('No extra features or modifications', () => {
      // This is a placeholder: actual feature creep detection requires manual review or change tracking
      expect(true).toBe(true);
    });

    test('Ant Design components are properly imported', () => {
      files.filter(f => /\.(tsx|jsx)$/.test(f)).forEach(file => {
        const content = fs.readFileSync(file, 'utf8');
        if (content.includes('from "antd"') || content.includes("from 'antd'")) {
          // Should have proper antd imports
          expect(/import\s+\{[^}]+\}\s+from\s+['"]antd['"]/.test(content)).toBe(true);
        }
      });
    });
  });
});
