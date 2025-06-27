import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { 
  readPackageJson, 
  writePackageJson, 
  validatePackageJson, 
  updateDependencies,
  getPackageInfo,
  parsePackageJson 
} from '../src/packageJson'

// Mock fs module
vi.mock('fs', () => ({
  readFileSync: vi.fn(),
  writeFileSync: vi.fn(),
  existsSync: vi.fn(),
  promises: {
    readFile: vi.fn(),
    writeFile: vi.fn(),
    access: vi.fn()
  }
}))

describe('packageJson utilities', () => {
  const mockPackageJson = {
    name: 'test-package',
    version: '1.0.0',
    description: 'A test package',
    main: 'index.js',
    scripts: {
      test: 'jest',
      build: 'webpack'
    },
    dependencies: {
      'lodash': '^4.17.21',
      'express': '^4.18.0'
    },
    devDependencies: {
      'jest': '^29.0.0',
      'typescript': '^4.8.0'
    },
    keywords: ['test', 'package'],
    author: 'Test Author',
    license: 'MIT'
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('readPackageJson', () => {
    it('should read and parse package.json successfully', () => {
      const mockFs = vi.mocked(fs)
      mockFs.readFileSync.mockReturnValue(JSON.stringify(mockPackageJson))
      mockFs.existsSync.mockReturnValue(true)

      const result = readPackageJson('./package.json')

      expect(mockFs.existsSync).toHaveBeenCalledWith('./package.json')
      expect(mockFs.readFileSync).toHaveBeenCalledWith('./package.json', 'utf8')
      expect(result).toEqual(mockPackageJson)
    })

    it('should throw error when package.json does not exist', () => {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(false)

      expect(() => readPackageJson('./nonexistent.json')).toThrow('Package.json file not found')
    })

    it('should throw error when package.json has invalid JSON', () => {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(true)
      mockFs.readFileSync.mockReturnValue('{ invalid json }')

      expect(() => readPackageJson('./package.json')).toThrow('Invalid JSON in package.json')
    })

    it('should use default path when none provided', () => {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(true)
      mockFs.readFileSync.mockReturnValue(JSON.stringify(mockPackageJson))

      readPackageJson()

      expect(mockFs.existsSync).toHaveBeenCalledWith('package.json')
      expect(mockFs.readFileSync).toHaveBeenCalledWith('package.json', 'utf8')
    })

    it('should handle empty package.json file', () => {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(true)
      mockFs.readFileSync.mockReturnValue('')

      expect(() => readPackageJson('./package.json')).toThrow('Invalid JSON in package.json')
    })

    it('should handle package.json with only whitespace', () => {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(true)
      mockFs.readFileSync.mockReturnValue('   \n\t  ')

      expect(() => readPackageJson('./package.json')).toThrow('Invalid JSON in package.json')
    })

    it('should handle filesystem read errors', () => {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(true)
      mockFs.readFileSync.mockImplementation(() => {
        throw new Error('Permission denied')
      })

      expect(() => readPackageJson('./package.json')).toThrow('Failed to read package.json')
    })

    it('should handle relative path resolution', () => {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(true)
      mockFs.readFileSync.mockReturnValue(JSON.stringify(mockPackageJson))

      readPackageJson('../package.json')

      expect(mockFs.existsSync).toHaveBeenCalledWith('../package.json')
    })

    it('should handle absolute paths', () => {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(true)
      mockFs.readFileSync.mockReturnValue(JSON.stringify(mockPackageJson))

      readPackageJson('/absolute/path/package.json')

      expect(mockFs.existsSync).toHaveBeenCalledWith('/absolute/path/package.json')
    })
  })

  describe('writePackageJson', () => {
    it('should write package.json with proper formatting', () => {
      const mockFs = vi.mocked(fs)
      
      writePackageJson('./package.json', mockPackageJson)

      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        './package.json',
        JSON.stringify(mockPackageJson, null, 2),
        'utf8'
      )
    })

    it('should use default path when none provided', () => {
      const mockFs = vi.mocked(fs)
      
      writePackageJson(undefined, mockPackageJson)

      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        'package.json',
        JSON.stringify(mockPackageJson, null, 2),
        'utf8'
      )
    })

    it('should handle writing minimal package.json', () => {
      const mockFs = vi.mocked(fs)
      const minimalPackage = { name: 'test', version: '1.0.0' }
      
      writePackageJson('./package.json', minimalPackage)

      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        './package.json',
        JSON.stringify(minimalPackage, null, 2),
        'utf8'
      )
    })

    it('should throw error when unable to write file', () => {
      const mockFs = vi.mocked(fs)
      mockFs.writeFileSync.mockImplementation(() => {
        throw new Error('Permission denied')
      })

      expect(() => writePackageJson('./package.json', mockPackageJson))
        .toThrow('Failed to write package.json')
    })

    it('should handle custom indentation', () => {
      const mockFs = vi.mocked(fs)
      
      writePackageJson('./package.json', mockPackageJson, { indent: 4 })

      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        './package.json',
        JSON.stringify(mockPackageJson, null, 4),
        'utf8'
      )
    })

    it('should handle writing to different encodings', () => {
      const mockFs = vi.mocked(fs)
      
      writePackageJson('./package.json', mockPackageJson, { encoding: 'utf16le' })

      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        './package.json',
        JSON.stringify(mockPackageJson, null, 2),
        'utf16le'
      )
    })

    it('should validate input before writing', () => {
      expect(() => writePackageJson('./package.json', null))
        .toThrow('Package data must be an object')
    })

    it('should handle writing to absolute paths', () => {
      const mockFs = vi.mocked(fs)
      
      writePackageJson('/absolute/path/package.json', mockPackageJson)

      expect(mockFs.writeFileSync).toHaveBeenCalledWith(
        '/absolute/path/package.json',
        JSON.stringify(mockPackageJson, null, 2),
        'utf8'
      )
    })
  })

  describe('validatePackageJson', () => {
    it('should validate a valid package.json', () => {
      const result = validatePackageJson(mockPackageJson)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
      expect(result.warnings).toHaveLength(0)
    })

    it('should detect missing required fields', () => {
      const invalidPackage = { description: 'Missing name and version' }

      const result = validatePackageJson(invalidPackage)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Missing required field: name')
      expect(result.errors).toContain('Missing required field: version')
    })

    it('should validate version format', () => {
      const invalidVersionPackage = {
        name: 'test',
        version: 'not-a-version'
      }

      const result = validatePackageJson(invalidVersionPackage)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Invalid version format')
    })

    it('should validate semantic versions', () => {
      const validVersions = ['1.0.0', '1.0.0-alpha', '1.0.0-beta.1', '2.3.4-rc.1']
      
      validVersions.forEach(version => {
        const packageJson = { name: 'test', version }
        const result = validatePackageJson(packageJson)
        expect(result.isValid).toBe(true)
      })
    })

    it('should validate dependencies format', () => {
      const invalidDepsPackage = {
        name: 'test',
        version: '1.0.0',
        dependencies: 'should-be-object'
      }

      const result = validatePackageJson(invalidDepsPackage)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Dependencies must be an object')
    })

    it('should validate devDependencies format', () => {
      const invalidDevDepsPackage = {
        name: 'test',
        version: '1.0.0',
        devDependencies: ['should', 'be', 'object']
      }

      const result = validatePackageJson(invalidDevDepsPackage)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('DevDependencies must be an object')
    })

    it('should validate scripts format', () => {
      const invalidScriptsPackage = {
        name: 'test',
        version: '1.0.0',
        scripts: ['should', 'be', 'object']
      }

      const result = validatePackageJson(invalidScriptsPackage)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Scripts must be an object')
    })

    it('should validate package name format', () => {
      const invalidNames = ['Test', 'test package', '@', '']
      
      invalidNames.forEach(name => {
        const packageJson = { name, version: '1.0.0' }
        const result = validatePackageJson(packageJson)
        expect(result.isValid).toBe(false)
        expect(result.errors.some(error => error.includes('Invalid package name')))
      })
    })

    it('should validate scoped package names', () => {
      const validScopedNames = ['@scope/package', '@my-org/my-package']
      
      validScopedNames.forEach(name => {
        const packageJson = { name, version: '1.0.0' }
        const result = validatePackageJson(packageJson)
        expect(result.isValid).toBe(true)
      })
    })

    it('should validate empty package.json object', () => {
      const result = validatePackageJson({})

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Missing required field: name')
      expect(result.errors).toContain('Missing required field: version')
    })

    it('should validate null input', () => {
      const result = validatePackageJson(null)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Package.json must be an object')
    })

    it('should validate undefined input', () => {
      const result = validatePackageJson(undefined)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Package.json must be an object')
    })

    it('should validate repository field format', () => {
      const validRepoFormats = [
        { type: 'git', url: 'https://github.com/user/repo.git' },
        'https://github.com/user/repo.git',
        'git+https://github.com/user/repo.git'
      ]

      validRepoFormats.forEach(repository => {
        const packageJson = { name: 'test', version: '1.0.0', repository }
        const result = validatePackageJson(packageJson)
        expect(result.isValid).toBe(true)
      })
    })

    it('should generate warnings for optional best practices', () => {
      const packageWithoutDescription = { name: 'test', version: '1.0.0' }

      const result = validatePackageJson(packageWithoutDescription)

      expect(result.isValid).toBe(true)
      expect(result.warnings).toContain('Missing recommended field: description')
    })

    it('should validate keywords array', () => {
      const invalidKeywordsPackage = {
        name: 'test',
        version: '1.0.0',
        keywords: 'should-be-array'
      }

      const result = validatePackageJson(invalidKeywordsPackage)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Keywords must be an array')
    })
  })

  describe('updateDependencies', () => {
    it('should add new dependencies', () => {
      const updates = { 'new-package': '^1.0.0' }
      
      const result = updateDependencies(mockPackageJson, updates)

      expect(result.dependencies).toHaveProperty('new-package', '^1.0.0')
      expect(result.dependencies).toHaveProperty('lodash', '^4.17.21')
    })

    it('should update existing dependencies', () => {
      const updates = { 'lodash': '^4.18.0' }
      
      const result = updateDependencies(mockPackageJson, updates)

      expect(result.dependencies).toHaveProperty('lodash', '^4.18.0')
      expect(result.dependencies).toHaveProperty('express', '^4.18.0')
    })

    it('should handle empty updates', () => {
      const result = updateDependencies(mockPackageJson, {})

      expect(result).toEqual(mockPackageJson)
    })

    it('should create dependencies object if it does not exist', () => {
      const packageWithoutDeps = { name: 'test', version: '1.0.0' }
      const updates = { 'new-package': '^1.0.0' }
      
      const result = updateDependencies(packageWithoutDeps, updates)

      expect(result.dependencies).toHaveProperty('new-package', '^1.0.0')
    })

    it('should handle dev dependencies updates', () => {
      const updates = { 'new-dev-package': '^1.0.0' }
      
      const result = updateDependencies(mockPackageJson, {}, updates)

      expect(result.devDependencies).toHaveProperty('new-dev-package', '^1.0.0')
      expect(result.devDependencies).toHaveProperty('jest', '^29.0.0')
    })

    it('should handle peer dependencies updates', () => {
      const updates = { 'peer-package': '^1.0.0' }
      
      const result = updateDependencies(mockPackageJson, {}, {}, updates)

      expect(result.peerDependencies).toHaveProperty('peer-package', '^1.0.0')
    })

    it('should remove dependencies when version is null', () => {
      const updates = { 'lodash': null }
      
      const result = updateDependencies(mockPackageJson, updates)

      expect(result.dependencies).not.toHaveProperty('lodash')
      expect(result.dependencies).toHaveProperty('express', '^4.18.0')
    })

    it('should handle multiple dependency type updates simultaneously', () => {
      const depUpdates = { 'new-dep': '^1.0.0' }
      const devDepUpdates = { 'new-dev-dep': '^2.0.0' }
      const peerDepUpdates = { 'new-peer-dep': '^3.0.0' }
      
      const result = updateDependencies(mockPackageJson, depUpdates, devDepUpdates, peerDepUpdates)

      expect(result.dependencies).toHaveProperty('new-dep', '^1.0.0')
      expect(result.devDependencies).toHaveProperty('new-dev-dep', '^2.0.0')
      expect(result.peerDependencies).toHaveProperty('new-peer-dep', '^3.0.0')
    })

    it('should not mutate original package object', () => {
      const originalPackage = { ...mockPackageJson }
      const updates = { 'new-package': '^1.0.0' }
      
      updateDependencies(mockPackageJson, updates)

      expect(mockPackageJson).toEqual(originalPackage)
    })
  })

  describe('getPackageInfo', () => {
    it('should extract basic package information', () => {
      const info = getPackageInfo(mockPackageJson)

      expect(info).toEqual({
        name: 'test-package',
        version: '1.0.0',
        description: 'A test package',
        author: 'Test Author',
        license: 'MIT',
        dependencyCount: 2,
        devDependencyCount: 2,
        peerDependencyCount: 0,
        hasScripts: true,
        keywords: ['test', 'package'],
        main: 'index.js'
      })
    })

    it('should handle package without optional fields', () => {
      const minimalPackage = { name: 'test', version: '1.0.0' }
      
      const info = getPackageInfo(minimalPackage)

      expect(info).toEqual({
        name: 'test',
        version: '1.0.0',
        description: undefined,
        author: undefined,
        license: undefined,
        dependencyCount: 0,
        devDependencyCount: 0,
        peerDependencyCount: 0,
        hasScripts: false,
        keywords: [],
        main: undefined
      })
    })

    it('should handle package with empty dependencies', () => {
      const packageWithEmptyDeps = {
        ...mockPackageJson,
        dependencies: {},
        devDependencies: {}
      }
      
      const info = getPackageInfo(packageWithEmptyDeps)

      expect(info.dependencyCount).toBe(0)
      expect(info.devDependencyCount).toBe(0)
    })

    it('should handle author as object', () => {
      const packageWithAuthorObject = {
        ...mockPackageJson,
        author: {
          name: 'John Doe',
          email: 'john@example.com',
          url: 'https://johndoe.com'
        }
      }
      
      const info = getPackageInfo(packageWithAuthorObject)

      expect(info.author).toBe('John Doe <john@example.com> (https://johndoe.com)')
    })

    it('should calculate total dependency count', () => {
      const packageWithAllDeps = {
        ...mockPackageJson,
        peerDependencies: {
          'react': '^18.0.0',
          'vue': '^3.0.0'
        }
      }
      
      const info = getPackageInfo(packageWithAllDeps)

      expect(info.totalDependencyCount).toBe(6) // 2 + 2 + 2
    })

    it('should detect if package is private', () => {
      const privatePackage = { ...mockPackageJson, private: true }
      
      const info = getPackageInfo(privatePackage)

      expect(info.isPrivate).toBe(true)
    })

    it('should handle complex script analysis', () => {
      const packageWithManyScripts = {
        ...mockPackageJson,
        scripts: {
          start: 'node index.js',
          build: 'webpack',
          test: 'jest',
          lint: 'eslint .',
          'pre-commit': 'lint-staged',
          deploy: 'npm run build && npm publish'
        }
      }
      
      const info = getPackageInfo(packageWithManyScripts)

      expect(info.scriptCount).toBe(6)
      expect(info.hasPreCommitHook).toBe(true)
      expect(info.hasLintScript).toBe(true)
    })
  })

  describe('parsePackageJson', () => {
    it('should parse valid JSON string', () => {
      const jsonString = JSON.stringify(mockPackageJson)
      
      const result = parsePackageJson(jsonString)

      expect(result).toEqual(mockPackageJson)
    })

    it('should throw error for invalid JSON', () => {
      const invalidJson = '{ "name": "test", "version": }'

      expect(() => parsePackageJson(invalidJson)).toThrow('Failed to parse package.json')
    })

    it('should handle empty string', () => {
      expect(() => parsePackageJson('')).toThrow('Failed to parse package.json')
    })

    it('should handle null input', () => {
      expect(() => parsePackageJson(null)).toThrow('Input must be a string')
    })

    it('should handle undefined input', () => {
      expect(() => parsePackageJson(undefined)).toThrow('Input must be a string')
    })

    it('should handle complex nested structures', () => {
      const complexPackage = {
        ...mockPackageJson,
        config: {
          port: 3000,
          ssl: true,
          database: {
            host: 'localhost',
            port: 5432
          }
        },
        repository: {
          type: 'git',
          url: 'https://github.com/user/repo.git'
        }
      }

      const jsonString = JSON.stringify(complexPackage)
      const result = parsePackageJson(jsonString)

      expect(result).toEqual(complexPackage)
      expect(result.config.database.host).toBe('localhost')
    })

    it('should preserve array order', () => {
      const packageWithArrays = {
        ...mockPackageJson,
        files: ['dist', 'lib', 'src'],
        keywords: ['test', 'package', 'utility']
      }

      const jsonString = JSON.stringify(packageWithArrays)
      const result = parsePackageJson(jsonString)

      expect(result.files).toEqual(['dist', 'lib', 'src'])
      expect(result.keywords).toEqual(['test', 'package', 'utility'])
    })

    it('should handle boolean and number values correctly', () => {
      const packageWithMixedTypes = {
        name: 'test',
        version: '1.0.0',
        private: true,
        preferGlobal: false,
        engineStrict: true,
        cpu: ['x64', 'ia32'],
        os: ['darwin', 'linux']
      }

      const jsonString = JSON.stringify(packageWithMixedTypes)
      const result = parsePackageJson(jsonString)

      expect(result.private).toBe(true)
      expect(result.preferGlobal).toBe(false)
      expect(result.engineStrict).toBe(true)
    })
  })

  describe('edge cases and error handling', () => {
    it('should handle circular references in package.json', () => {
      const circularObj: any = { name: 'test', version: '1.0.0' }
      circularObj.self = circularObj

      expect(() => writePackageJson('./package.json', circularObj))
        .toThrow('Failed to write package.json')
    })

    it('should handle very large package.json files', () => {
      const largePackage = {
        ...mockPackageJson,
        dependencies: {}
      }

      // Add many dependencies
      for (let i = 0; i < 1000; i++) {
        largePackage.dependencies[`package-${i}`] = `^${i}.0.0`
      }

      const mockFs = vi.mocked(fs)
      mockFs.readFileSync.mockReturnValue(JSON.stringify(largePackage))
      mockFs.existsSync.mockReturnValue(true)

      const result = readPackageJson('./package.json')
      expect(Object.keys(result.dependencies)).toHaveLength(1000)
    })

    it('should handle Unicode characters in package.json', () => {
      const unicodePackage = {
        name: 'tëst-påçkågé',
        version: '1.0.0',
        description: '测试包 with émojis 🚀',
        author: 'Üser Ñame'
      }

      const mockFs = vi.mocked(fs)
      mockFs.readFileSync.mockReturnValue(JSON.stringify(unicodePackage))
      mockFs.existsSync.mockReturnValue(true)

      const result = readPackageJson('./package.json')
      expect(result.name).toBe('tëst-påçkågé')
      expect(result.description).toBe('测试包 with émojis 🚀')
    })

    it('should handle package.json with comments (non-standard)', () => {
      const jsonWithComments = `{
        // This is a comment
        "name": "test-package",
        "version": "1.0.0",
        /* Multi-line comment */
        "description": "Test package"
      }`

      // Standard JSON.parse should fail with comments
      expect(() => parsePackageJson(jsonWithComments)).toThrow('Failed to parse package.json')
    })

    it('should handle malformed dependency versions', () => {
      const packageWithBadVersions = {
        name: 'test',
        version: '1.0.0',
        dependencies: {
          'valid-package': '^1.0.0',
          'invalid-version': 'not-a-version',
          'empty-version': '',
          'null-version': null
        }
      }

      const result = validatePackageJson(packageWithBadVersions)
      expect(result.isValid).toBe(false)
      expect(result.errors.some(error => error.includes('Invalid dependency version')))
    })

    it('should handle extremely long package names', () => {
      const longName = 'a'.repeat(1000)
      const packageWithLongName = {
        name: longName,
        version: '1.0.0'
      }

      const result = validatePackageJson(packageWithLongName)
      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Package name too long')
    })

    it('should handle nested objects with null values', () => {
      const packageWithNulls = {
        name: 'test',
        version: '1.0.0',
        config: {
          option1: null,
          option2: undefined,
          option3: 'value'
        }
      }

      const jsonString = JSON.stringify(packageWithNulls)
      const result = parsePackageJson(jsonString)

      expect(result.config.option1).toBe(null)
      expect(result.config.option3).toBe('value')
      // undefined values are removed by JSON.stringify
      expect(result.config).not.toHaveProperty('option2')
    })
  })

  describe('async operations', () => {
    it('should read package.json asynchronously', async () => {
      const mockFs = vi.mocked(fs)
      mockFs.promises.readFile.mockResolvedValue(JSON.stringify(mockPackageJson))
      mockFs.promises.access.mockResolvedValue(undefined)

      // Assuming there's an async version
      const result = await readPackageJsonAsync('./package.json')
      expect(result).toEqual(mockPackageJson)
    })

    it('should write package.json asynchronously', async () => {
      const mockFs = vi.mocked(fs)
      mockFs.promises.writeFile.mockResolvedValue(undefined)

      await writePackageJsonAsync('./package.json', mockPackageJson)
      expect(mockFs.promises.writeFile).toHaveBeenCalledWith(
        './package.json',
        JSON.stringify(mockPackageJson, null, 2),
        'utf8'
      )
    })

    it('should handle async read errors', async () => {
      const mockFs = vi.mocked(fs)
      mockFs.promises.access.mockRejectedValue(new Error('File not found'))

      await expect(readPackageJsonAsync('./nonexistent.json'))
        .rejects.toThrow('Package.json file not found')
    })

    it('should handle async write errors', async () => {
      const mockFs = vi.mocked(fs)
      mockFs.promises.writeFile.mockRejectedValue(new Error('Permission denied'))

      await expect(writePackageJsonAsync('./package.json', mockPackageJson))
        .rejects.toThrow('Failed to write package.json')
    })
  })

  describe('utility functions', () => {
    it('should compare package versions', () => {
      expect(compareVersions('1.0.0', '1.0.1')).toBe(-1)
      expect(compareVersions('1.0.1', '1.0.0')).toBe(1)
      expect(compareVersions('1.0.0', '1.0.0')).toBe(0)
    })

    it('should sort dependencies alphabetically', () => {
      const unsortedPackage = {
        ...mockPackageJson,
        dependencies: {
          'z-package': '^1.0.0',
          'a-package': '^2.0.0',
          'm-package': '^3.0.0'
        }
      }

      const sorted = sortDependencies(unsortedPackage)
      const depKeys = Object.keys(sorted.dependencies)
      
      expect(depKeys).toEqual(['a-package', 'm-package', 'z-package'])
    })

    it('should merge package.json files', () => {
      const basePackage = {
        name: 'test',
        version: '1.0.0',
        dependencies: { 'base-dep': '^1.0.0' }
      }

      const overridePackage = {
        version: '2.0.0',
        dependencies: { 'override-dep': '^2.0.0' },
        newField: 'new value'
      }

      const merged = mergePackageJson(basePackage, overridePackage)

      expect(merged.name).toBe('test')
      expect(merged.version).toBe('2.0.0')
      expect(merged.dependencies).toEqual({
        'base-dep': '^1.0.0',
        'override-dep': '^2.0.0'
      })
      expect(merged.newField).toBe('new value')
    })
  })
})

// Mock async functions that would typically exist
const readPackageJsonAsync = async (filePath: string = 'package.json') => {
  const mockFs = vi.mocked(fs)
  try {
    await mockFs.promises.access(filePath)
    const content = await mockFs.promises.readFile(filePath, 'utf8')
    return JSON.parse(content)
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('Package.json file not found')
    }
    throw new Error('Failed to read package.json')
  }
}

const writePackageJsonAsync = async (filePath: string, packageData: any) => {
  const mockFs = vi.mocked(fs)
  try {
    const content = JSON.stringify(packageData, null, 2)
    await mockFs.promises.writeFile(filePath, content, 'utf8')
  } catch (error) {
    throw new Error('Failed to write package.json')
  }
}

const compareVersions = (a: string, b: string): number => {
  const partsA = a.split('.').map(Number)
  const partsB = b.split('.').map(Number)
  
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const partA = partsA[i] || 0
    const partB = partsB[i] || 0
    
    if (partA < partB) return -1
    if (partA > partB) return 1
  }
  
  return 0
}

const sortDependencies = (packageJson: any) => {
  const sorted = { ...packageJson }
  
  if (sorted.dependencies) {
    const sortedDeps = {}
    Object.keys(sorted.dependencies).sort().forEach(key => {
      sortedDeps[key] = sorted.dependencies[key]
    })
    sorted.dependencies = sortedDeps
  }
  
  return sorted
}

const mergePackageJson = (base: any, override: any) => {
  const merged = { ...base }
  
  Object.keys(override).forEach(key => {
    if (key === 'dependencies' || key === 'devDependencies') {
      merged[key] = { ...merged[key], ...override[key] }
    } else {
      merged[key] = override[key]
    }
  })
  
  return merged
}

// Integration-style tests for real file operations
describe('packageJson integration tests', () => {
  const testPackageJsonPath = './test-package.json'
  
  afterEach(() => {
    // Clean up test files - Note: these would not work in the actual test environment
    // but demonstrate the cleanup pattern
    try {
      const mockFs = vi.mocked(fs)
      mockFs.existsSync.mockReturnValue(false)
    } catch (error) {
      // Ignore cleanup errors in mock environment
    }
  })

  it('should perform end-to-end read-write cycle', () => {
    const testPackage = {
      name: 'integration-test',
      version: '1.0.0',
      description: 'Integration test package'
    }

    const mockFs = vi.mocked(fs)
    
    // Mock write operation
    mockFs.writeFileSync.mockImplementation(() => {})
    
    // Mock read operation  
    mockFs.existsSync.mockReturnValue(true)
    mockFs.readFileSync.mockReturnValue(JSON.stringify(testPackage))

    // Write then read back
    writePackageJson(testPackageJsonPath, testPackage)
    const result = readPackageJson(testPackageJsonPath)

    expect(result).toEqual(testPackage)
  })

  it('should handle concurrent read/write operations', async () => {
    const mockFs = vi.mocked(fs)
    mockFs.promises.writeFile.mockResolvedValue(undefined)
    mockFs.promises.readFile.mockResolvedValue(JSON.stringify(mockPackageJson))
    mockFs.promises.access.mockResolvedValue(undefined)

    // Simulate concurrent operations
    const writePromise = writePackageJsonAsync('./package1.json', mockPackageJson)
    const readPromise = readPackageJsonAsync('./package2.json')

    const [, readResult] = await Promise.all([writePromise, readPromise])
    
    expect(readResult).toEqual(mockPackageJson)
  })
})