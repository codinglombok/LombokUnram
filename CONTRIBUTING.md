# Contributing to LombokUnram

Thank you for your interest in contributing to LombokUnram! We welcome all types of contributions.

## Code of Conduct

Please be respectful and professional. We're building this library together.

## Getting Started

### Prerequisites
- Node.js 16+
- npm or yarn

### Setup

```bash
git clone https://github.com/codinglombok/LombokUnram.git
cd LombokUnram
npm install
npm run build
```

### Development Workflow

1. **Create a branch**
   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/your-bug-fix
   ```

2. **Write code**
   - Follow TypeScript strict mode
   - No `any` types
   - Add JSDoc comments
   - Keep functions focused and testable

3. **Add tests**
   ```bash
   npm run test
   ```
   - Write tests for new features
   - Ensure all tests pass
   - Aim for >90% coverage

4. **Build and check**
   ```bash
   npm run build
   npm run lint
   ```

5. **Commit with meaningful messages**
   ```bash
   git commit -m "feat: add SIFT algorithm"
   # or
   git commit -m "fix: resolve bug in Hough circles"
   ```

6. **Push and create PR**
   ```bash
   git push origin feature/your-feature-name
   ```

## Contribution Types

### Bug Fixes
- Create an issue first if one doesn't exist
- Provide a minimal reproducible example
- Include the fix and tests

### New Features
- Discuss in an issue first (we may reject large changes)
- Implement with tests and documentation
- Update README if it's a major feature
- Add example/use case

### Documentation
- Fix typos and clarifications
- Add examples
- Improve API documentation
- Add tutorials

### Performance
- Include before/after benchmarks
- Test on multiple browsers/Node versions
- Document trade-offs

## Code Style

### TypeScript
- Strict mode enabled (`tsconfig.json`)
- No `any` types (use `unknown` or proper types)
- Explicit return types on functions
- JSDoc on public APIs

Example:
```typescript
/**
 * Detect corners using Harris corner detection.
 * @param image - Grayscale image (uint8)
 * @param k - Harris constant (default: 0.04)
 * @returns Array of detected corners with response values
 */
export function harrisCorners(
  image: ImageBuffer,
  k: number = 0.04
): Corner[] {
  // implementation
}
```

### Testing
```typescript
describe('harrisCorners', () => {
  it('should detect corners in synthetic image', () => {
    // Arrange
    const image = createSyntheticImage();
    
    // Act
    const corners = harrisCorners(image);
    
    // Assert
    expect(corners).toHaveLength(4); // expect 4 corners
  });
});
```

### Performance
- Use `npm run bench` to benchmark
- Document performance characteristics
- Optimize critical paths

## Commit Message Format

Follow conventional commits:
```
type(scope): subject

body (optional)

footer (optional)
```

Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`

Examples:
- `feat(corners): add Shi-Tomasi corner detection`
- `fix(canny): resolve edge case with small images`
- `docs(readme): add performance benchmarks`
- `perf(gaussian): optimize separable convolution`

## Pull Request Process

1. **Before submitting:**
   - [ ] Code builds without errors
   - [ ] All tests pass
   - [ ] No TypeScript errors
   - [ ] Linting passes
   - [ ] Tests added for new features
   - [ ] Documentation updated

2. **PR Title:** Clear, descriptive
   - `feat: add ORB feature detector`
   - `fix: resolve memory leak in Hough transform`

3. **PR Description:**
   - What does this PR do?
   - Why is it needed?
   - Any breaking changes?
   - Related issues?

4. **Review Process:**
   - Maintainers will review within 7 days
   - Respond to feedback promptly
   - Push updates to the same branch

## Testing Requirements

### Unit Tests
- Test individual functions
- Cover edge cases
- Test error handling

### Integration Tests
- Test multi-step pipelines
- Test with real images
- Test different input types

### Performance Tests
- Benchmark critical paths
- Compare with OpenCV where applicable
- Document baseline

### Running Tests
```bash
npm run test           # Run all tests
npm run test:ui        # Interactive mode
npm run bench          # Run benchmarks
npm run coverage       # Check coverage
```

## Documentation

### JSDoc
Every public function/class must have JSDoc:
```typescript
/**
 * Brief description.
 * 
 * @param param1 - Parameter description
 * @param param2 - Parameter description (with options)
 * @returns Return value description
 * @throws Error if something goes wrong
 * @example
 * // Basic usage
 * const result = myFunction(img);
 */
```

### Markdown Files
- Keep lines under 100 characters
- Use clear headings
- Include code examples
- Provide links to related docs

## Reporting Issues

### Bug Reports
Include:
- Minimal reproducible example
- Expected vs actual behavior
- Browser/Node version
- System info (if relevant)

### Feature Requests
Include:
- Use case / motivation
- Example code (if possible)
- Alternative solutions considered
- Potential drawbacks

## Questions?

- Open a GitHub Discussion
- Email: support@codinglombok.dev
- Check existing issues/PRs

## Recognition

Contributors will be:
- Listed in README
- Credited in release notes
- Featured in announcements

Thank you for contributing!
