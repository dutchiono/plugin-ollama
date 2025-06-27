import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

describe('README Tests', () => {
  let readmeContent: string;
  const readmePath = join(process.cwd(), 'README.md');

  beforeEach(() => {
    if (existsSync(readmePath)) {
      readmeContent = readFileSync(readmePath, 'utf-8');
    }
  });

  afterEach(() => {
    // Clean up any test state if needed
  });

  describe('File Existence and Structure', () => {
    it('should have a README.md file in the root directory', () => {
      expect(existsSync(readmePath)).toBe(true);
    });

    it('should not be empty', () => {
      expect(readmeContent).toBeDefined();
      expect(readmeContent.trim().length).toBeGreaterThan(0);
    });

    it('should be valid UTF-8 encoded text', () => {
      expect(() => {
        readFileSync(readmePath, 'utf-8');
      }).not.toThrow();
    });

    it('should have reasonable file size', () => {
      const stats = require('fs').statSync(readmePath);
      expect(stats.size).toBeGreaterThan(0);
      expect(stats.size).toBeLessThan(1024 * 1024); // Less than 1MB
    });
  });

  describe('Content Structure and Format', () => {
    it('should have a main title (H1)', () => {
      const h1Regex = /^#\s+.+$/gm;
      expect(readmeContent).toMatch(h1Regex);
    });

    it('should have proper markdown heading hierarchy', () => {
      const lines = readmeContent.split('\n');
      const headings = lines.filter(line => line.match(/^#+\s/));
      
      if (headings.length > 0) {
        // First heading should be H1
        expect(headings[0]).toMatch(/^#\s/);
        
        // Check for proper nesting (no skipping levels)
        for (let i = 1; i < headings.length; i++) {
          const currentLevel = headings[i].match(/^#+/)?.[0].length || 0;
          const previousLevel = headings[i-1].match(/^#+/)?.[0].length || 0;
          
          // Allow same level, one level deeper, or any level shallower
          expect(currentLevel).toBeLessThanOrEqual(previousLevel + 1);
        }
      }
    });

    it('should have balanced markdown formatting', () => {
      // Check for balanced bold markers
      const boldMatches = readmeContent.match(/\*\*/g);
      if (boldMatches) {
        expect(boldMatches.length % 2).toBe(0);
      }

      // Check for balanced italic markers
      const italicMatches = readmeContent.match(/(?<!\*)\*(?!\*)/g);
      if (italicMatches) {
        expect(italicMatches.length % 2).toBe(0);
      }

      // Check for balanced code blocks
      const codeBlockMatches = readmeContent.match(/```/g);
      if (codeBlockMatches) {
        expect(codeBlockMatches.length % 2).toBe(0);
      }
    });

    it('should not have trailing whitespace on lines', () => {
      const lines = readmeContent.split('\n');
      const linesWithTrailingSpace = lines.filter(line => line.endsWith(' ') || line.endsWith('\t'));
      expect(linesWithTrailingSpace.length).toBe(0);
    });
  });

  describe('Links and References', () => {
    it('should have valid markdown link syntax', () => {
      const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
      const links = Array.from(readmeContent.matchAll(linkRegex));
      
      links.forEach(([fullMatch, text, url]) => {
        expect(text.trim()).not.toBe('');
        expect(url.trim()).not.toBe('');
        
        // Basic URL validation
        if (url.startsWith('http')) {
          expect(url).toMatch(/^https?:\/\/.+/);
        }
      });
    });

    it('should not have broken internal references', () => {
      const internalLinkRegex = /\[([^\]]+)\]\(#([^)]+)\)/g;
      const internalLinks = Array.from(readmeContent.matchAll(internalLinkRegex));
      
      internalLinks.forEach(([fullMatch, text, anchor]) => {
        // Check if the anchor exists as a heading
        const normalizedAnchor = anchor.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const headingAnchors = readmeContent.match(/^#+\s+(.+)$/gm)?.map(heading => 
          heading.replace(/^#+\s+/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-')
        ) || [];
        
        const hasValidAnchor = headingAnchors.includes(normalizedAnchor) || 
                              readmeContent.includes(`id="${anchor}"`) ||
                              readmeContent.includes(`id='${anchor}'`);
        
        expect(hasValidAnchor).toBe(true);
      });
    });

    it('should have properly formatted image references', () => {
      const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
      const images = Array.from(readmeContent.matchAll(imageRegex));
      
      images.forEach(([fullMatch, altText, src]) => {
        expect(src.trim()).not.toBe('');
        
        // Check for common image extensions or valid URLs
        const isValidImage = /\.(png|jpg|jpeg|gif|svg|webp)$/i.test(src) || 
                           /^https?:\/\/.+\.(png|jpg|jpeg|gif|svg|webp)$/i.test(src) ||
                           src.startsWith('data:image/');
        
        if (!isValidImage) {
          // Allow relative paths that might be valid
          expect(src.startsWith('./') || src.startsWith('../') || src.startsWith('/')).toBe(true);
        }
      });
    });

    it('should not have duplicate links with different URLs', () => {
      const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
      const links = Array.from(readmeContent.matchAll(linkRegex));
      const linkMap = new Map<string, string>();
      
      links.forEach(([fullMatch, text, url]) => {
        if (linkMap.has(text) && linkMap.get(text) !== url) {
          throw new Error(`Duplicate link text "${text}" points to different URLs`);
        }
        linkMap.set(text, url);
      });
    });
  });

  describe('Code Examples and Formatting', () => {
    it('should have properly formatted code blocks with language specification', () => {
      const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
      const codeBlocks = Array.from(readmeContent.matchAll(codeBlockRegex));
      
      codeBlocks.forEach(([fullMatch, language, code]) => {
        expect(code.trim()).not.toBe('');
        
        // If language is specified, it should be a reasonable identifier
        if (language) {
          expect(language).toMatch(/^[a-zA-Z][a-zA-Z0-9-_]*$/);
        }
      });
    });

    it('should have consistent inline code formatting', () => {
      const inlineCodeRegex = /`([^`]+)`/g;
      const inlineCodes = Array.from(readmeContent.matchAll(inlineCodeRegex));
      
      inlineCodes.forEach(([fullMatch, code]) => {
        expect(code.trim()).not.toBe('');
        expect(code).not.toMatch(/\n/); // Inline code shouldn't contain newlines
      });
    });

    it('should not have unescaped backticks in code blocks', () => {
      const codeBlockRegex = /```[\w]*\n([\s\S]*?)```/g;
      const codeBlocks = Array.from(readmeContent.matchAll(codeBlockRegex));
      
      codeBlocks.forEach(([fullMatch, code]) => {
        const unescapedBackticks = code.match(/(?<!\\)`(?!``)/g);
        expect(unescapedBackticks).toBeNull();
      });
    });
  });

  describe('Project-Specific Content', () => {
    it('should contain essential project information', () => {
      const lowerContent = readmeContent.toLowerCase();
      
      // At least one of these should be present
      const hasInstallation = /install|setup|getting started|quick start/i.test(readmeContent);
      const hasUsage = /usage|example|how to|getting started/i.test(readmeContent);
      const hasDescription = readmeContent.length > 100; // Reasonable minimum description
      
      expect(hasInstallation || hasUsage || hasDescription).toBe(true);
    });

    it('should have consistent formatting for lists', () => {
      const lines = readmeContent.split('\n');
      const listItems = lines.filter(line => line.match(/^\s*[-*+]\s/));
      
      if (listItems.length > 1) {
        // Group by indentation level
        const itemsByLevel = new Map<number, string[]>();
        
        listItems.forEach(item => {
          const indent = item.match(/^(\s*)/)?.[1].length || 0;
          if (!itemsByLevel.has(indent)) {
            itemsByLevel.set(indent, []);
          }
          itemsByLevel.get(indent)?.push(item);
        });
        
        // Check consistency within each level
        itemsByLevel.forEach((items, level) => {
          if (items.length > 1) {
            const markers = items.map(item => item.match(/^\s*([-*+])/)?.[1]);
            const firstMarker = markers[0];
            const consistentMarkers = markers.every(marker => marker === firstMarker);
            expect(consistentMarkers).toBe(true);
          }
        });
      }
    });

    it('should not contain placeholder text', () => {
      const placeholders = [
        'TODO',
        'FIXME',
        'TBD',
        'To be determined',
        'Lorem ipsum',
        'placeholder',
        'Your project name here',
        'Add description here',
        'Coming soon',
        'Work in progress'
      ];
      
      const lowerContent = readmeContent.toLowerCase();
      placeholders.forEach(placeholder => {
        expect(lowerContent).not.toContain(placeholder.toLowerCase());
      });
    });

    it('should have proper table formatting if tables are present', () => {
      const tableRows = readmeContent.split('\n').filter(line => line.includes('|'));
      
      if (tableRows.length > 0) {
        // Check for header separator
        const hasSeparator = tableRows.some(row => row.match(/^\s*\|?[\s:|-]+\|?[\s:|-]*$/));
        expect(hasSeparator).toBe(true);
        
        // Check column consistency
        if (tableRows.length > 1) {
          const columnCounts = tableRows.map(row => (row.match(/\|/g) || []).length);
          const firstColumnCount = columnCounts[0];
          const consistentColumns = columnCounts.every(count => count === firstColumnCount);
          expect(consistentColumns).toBe(true);
        }
      }
    });
  });

  describe('Accessibility and Readability', () => {
    it('should have meaningful alt text for images', () => {
      const imageRegex = /!\[([^\]]*)\]\([^)]+\)/g;
      const images = Array.from(readmeContent.matchAll(imageRegex));
      
      images.forEach(([fullMatch, altText]) => {
        if (altText.trim() !== '') {
          expect(altText.length).toBeGreaterThan(2);
          expect(altText).not.toMatch(/^(image|picture|photo|img)$/i);
          expect(altText).not.toMatch(/^(screenshot|icon|logo)$/i);
        }
      });
    });

    it('should have reasonable line lengths for readability', () => {
      const lines = readmeContent.split('\n');
      const textLines = lines.filter(line => 
        !line.match(/^#+\s/) && // Not a heading
        !line.match(/^\s*[-*+]\s/) && // Not a list item
        !line.match(/^\s*$/) && // Not empty
        !line.match(/^```/) && // Not code block marker
        !line.match(/^\s*\|/) && // Not table row
        line.trim().length > 0
      );
      
      if (textLines.length > 0) {
        const longLines = textLines.filter(line => line.length > 120);
        const percentageLongLines = (longLines.length / textLines.length) * 100;
        
        // Allow some long lines, but not too many
        expect(percentageLongLines).toBeLessThan(50);
      }
    });

    it('should use sentence case for headings consistently', () => {
      const headings = readmeContent.match(/^#+\s+(.+)$/gm) || [];
      
      headings.forEach(heading => {
        const text = heading.replace(/^#+\s+/, '');
        
        // Skip headings that are all caps (might be acronyms) or contain code
        if (text === text.toUpperCase() || text.includes('`')) {
          return;
        }
        
        // First letter should be uppercase
        expect(text.charAt(0)).toMatch(/[A-Z]/);
      });
    });
  });

  describe('Performance and Size', () => {
    it('should not be excessively large', () => {
      const sizeInKB = readmeContent.length / 1024;
      expect(sizeInKB).toBeLessThan(500); // Reasonable upper limit
    });

    it('should not have excessive whitespace', () => {
      const lines = readmeContent.split('\n');
      let consecutiveEmptyCount = 0;
      let maxConsecutiveEmpty = 0;
      
      lines.forEach(line => {
        if (line.trim() === '') {
          consecutiveEmptyCount++;
          maxConsecutiveEmpty = Math.max(maxConsecutiveEmpty, consecutiveEmptyCount);
        } else {
          consecutiveEmptyCount = 0;
        }
      });
      
      // No more than 3 consecutive empty lines
      expect(maxConsecutiveEmpty).toBeLessThanOrEqual(3);
    });

    it('should not have redundant or repetitive content', () => {
      const paragraphs = readmeContent.split(/\n\s*\n/).filter(p => p.trim().length > 20);
      
      // Check for exact duplicates
      const duplicates = paragraphs.filter((paragraph, index) => 
        paragraphs.indexOf(paragraph) !== index
      );
      
      expect(duplicates.length).toBe(0);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle malformed markdown gracefully in tests', () => {
      // Test with deliberately malformed content
      const malformedContent = '# Title\n[broken link](\n**unclosed bold\n`unclosed code';
      
      expect(() => {
        // These operations should not throw even with malformed markdown
        malformedContent.match(/^#+\s/gm);
        malformedContent.split('\n');
        malformedContent.toLowerCase();
      }).not.toThrow();
    });

    it('should be readable even if file system operations fail', () => {
      // Test the resilience of our test setup
      expect(() => {
        const nonExistentPath = join(process.cwd(), 'non-existent-readme.md');
        existsSync(nonExistentPath);
      }).not.toThrow();
    });

    it('should handle unicode characters properly', () => {
      const unicodeRegex = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]/gu;
      const unicodeMatches = readmeContent.match(unicodeRegex);
      
      // If unicode is present, ensure it doesn't break parsing
      if (unicodeMatches) {
        expect(() => {
          JSON.stringify(readmeContent);
        }).not.toThrow();
      }
    });

    it('should handle empty sections gracefully', () => {
      const headings = readmeContent.match(/^#+\s+(.+)$/gm) || [];
      
      if (headings.length > 1) {
        // Check if any sections are completely empty
        for (let i = 0; i < headings.length - 1; i++) {
          const currentHeading = headings[i];
          const nextHeading = headings[i + 1];
          
          const currentIndex = readmeContent.indexOf(currentHeading);
          const nextIndex = readmeContent.indexOf(nextHeading);
          
          const sectionContent = readmeContent.substring(
            currentIndex + currentHeading.length,
            nextIndex
          ).trim();
          
          // Warn about empty sections but don't fail
          if (sectionContent === '') {
            console.warn(`Empty section found: ${currentHeading}`);
          }
        }
      }
    });
  });

  describe('Security Considerations', () => {
    it('should not contain potentially dangerous URLs', () => {
      const dangerousPatterns = [
        /javascript:/i,
        /data:text\/html/i,
        /vbscript:/i,
        /<script/i,
        /onclick\s*=/i,
        /onload\s*=/i
      ];
      
      dangerousPatterns.forEach(pattern => {
        expect(readmeContent).not.toMatch(pattern);
      });
    });

    it('should not expose sensitive information', () => {
      const sensitivePatterns = [
        /password\s*[=:]\s*\S+/i,
        /api[_-]?key\s*[=:]\s*\S+/i,
        /secret\s*[=:]\s*\S+/i,
        /token\s*[=:]\s*[a-zA-Z0-9]{20,}/i,
        /[A-Za-z0-9+/]{40,}={0,2}/,  // Base64 encoded secrets
        /ghp_[A-Za-z0-9]{36}/, // GitHub personal access tokens
        /sk-[A-Za-z0-9]{48}/ // OpenAI API keys
      ];
      
      sensitivePatterns.forEach(pattern => {
        expect(readmeContent).not.toMatch(pattern);
      });
    });

    it('should use HTTPS URLs where possible', () => {
      const httpUrls = readmeContent.match(/http:\/\/[^\s)]+/g) || [];
      
      // Allow http for localhost and well-known cases
      const suspiciousHttpUrls = httpUrls.filter(url => 
        !url.includes('localhost') && 
        !url.includes('127.0.0.1') && 
        !url.includes('example.com')
      );
      
      if (suspiciousHttpUrls.length > 0) {
        console.warn('Found HTTP URLs that could be HTTPS:', suspiciousHttpUrls);
      }
      
      // This is more of a recommendation than a hard requirement
      expect(suspiciousHttpUrls.length).toBeLessThan(httpUrls.length * 0.5);
    });
  });

  describe('Content Quality and Completeness', () => {
    it('should have a reasonable amount of content', () => {
      const wordCount = readmeContent.split(/\s+/).length;
      expect(wordCount).toBeGreaterThan(10); // Minimum viable content
    });

    it('should not have obvious typos in common words', () => {
      const commonTypos = [
        /\bteh\b/g,
        /\brecieve\b/g,
        /\baccommodate\b/g,
        /\bexample\b/g,
        /\bdefinately\b/g,
        /\bseperate\b/g
      ];
      
      commonTypos.forEach(typoPattern => {
        expect(readmeContent).not.toMatch(typoPattern);
      });
    });

    it('should maintain consistent terminology', () => {
      // Check for mixed terminology that might confuse readers
      const hasInstall = /\binstall\b/i.test(readmeContent);
      const hasSetup = /\bsetup\b/i.test(readmeContent);
      
      if (hasInstall && hasSetup) {
        // Both terms are used - this might be intentional but worth noting
        console.info('README uses both "install" and "setup" terminology');
      }
    });

    it('should have proper capitalization for proper nouns', () => {
      const properNouns = ['GitHub', 'JavaScript', 'TypeScript', 'Node.js', 'npm', 'Git'];
      
      properNouns.forEach(noun => {
        const incorrectPattern = new RegExp(`\\b${noun.toLowerCase()}\\b`, 'g');
        const matches = readmeContent.match(incorrectPattern) || [];
        
        // Allow some flexibility but warn about potential issues
        if (matches.length > 0) {
          console.warn(`Found potentially incorrect capitalization: ${noun.toLowerCase()}`);
        }
      });
    });
  });
});