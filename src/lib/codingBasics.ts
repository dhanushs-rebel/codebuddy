export type LanguageId = 'c' | 'cpp' | 'java' | 'python' | 'javascript';

export const CATEGORY_NAMES = [
  'Basic Syntax',
  'Variables and Data Types',
  'Operators',
  'Conditional Statements',
  'Loops',
  'Arrays and Strings',
  'Functions',
  'Object-Oriented Programming',
  'Built-in Methods',
  'Commonly Used Libraries',
] as const;

export type CategoryName = (typeof CATEGORY_NAMES)[number];

export interface MethodReference {
  name: string;
  category: CategoryName;
  description: string;
  syntax: string;
  parameters: string;
  returnValue: string;
  example: string;
  output: string;
}

export interface LanguageTopic {
  category: CategoryName;
  summary: string;
  snippet: string;
}

export interface LanguageReference {
  id: LanguageId;
  name: string;
  tagline: string;
  accent: string;
  topics: LanguageTopic[];
  methods: MethodReference[];
}

export const LANGUAGES: LanguageReference[] = [
  {
    id: 'c',
    name: 'C',
    tagline: 'A small, powerful systems language close to the machine.',
    accent: '#5B7C99',
    topics: [
      {
        category: 'Basic Syntax',
        summary:
          'A C program is built from functions. Execution starts in main(). Statements end with semicolons, blocks use braces, and headers are included with #include.',
        snippet: `#include <stdio.h>\n\nint main(void) {\n    printf("Hello, C!\\n");\n    return 0;\n}`,
      },
      {
        category: 'Variables and Data Types',
        summary:
          'C is statically typed. Common primitive types include int, float, double, char, and _Bool. Variables must be declared with a type before use.',
        snippet: `int age = 20;\ndouble price = 19.99;\nchar grade = 'A';\n_Bool isReady = 1;`,
      },
      {
        category: 'Operators',
        summary:
          'C provides arithmetic (+ - * / %), comparison (== != < > <= >=), logical (&& || !), assignment (= += -=), and pointer/address operators (& *).',
        snippet: `int a = 10, b = 3;\nint sum = a + b;\nint mod = a % b;\nint isGreater = (a > b);`,
      },
      {
        category: 'Conditional Statements',
        summary:
          'Use if, else if, and else for branching. switch selects among integer or enum values (and characters), with break to prevent fall-through.',
        snippet: `int score = 85;\nif (score >= 90) {\n    printf("A\\n");\n} else if (score >= 80) {\n    printf("B\\n");\n} else {\n    printf("C\\n");\n}`,
      },
      {
        category: 'Loops',
        summary:
          'C supports for, while, and do-while loops. Use break to exit early and continue to skip to the next iteration.',
        snippet: `for (int i = 1; i <= 3; i++) {\n    printf("%d\\n", i);\n}`,
      },
      {
        category: 'Arrays and Strings',
        summary:
          'Arrays hold fixed-size elements of one type. C strings are null-terminated char arrays (ending with \'\\0\'); string handling uses functions from <string.h>.',
        snippet: `int nums[3] = {1, 2, 3};\nchar name[] = "Ada";\nprintf("%c\\n", name[0]); /* A */`,
      },
      {
        category: 'Functions',
        summary:
          'Functions declare a return type, name, and parameters. Declarations (prototypes) can appear before definitions. Arguments are passed by value; pointers enable mutation.',
        snippet: `int add(int a, int b) {\n    return a + b;\n}\n\nint main(void) {\n    printf("%d\\n", add(2, 3));\n    return 0;\n}`,
      },
      {
        category: 'Object-Oriented Programming',
        summary:
          'C has no classes or inheritance. You model data with struct and behavior with functions that take struct pointers. Function pointers can provide polymorphism-like behavior.',
        snippet: `#include <stdio.h>\n\ntypedef struct {\n    const char *name;\n    int age;\n} Person;\n\nvoid greet(const Person *p) {\n    printf("Hi, %s\\n", p->name);\n}\n\nint main(void) {\n    Person p = {"Ada", 30};\n    greet(&p);\n    return 0;\n}`,
      },
      {
        category: 'Built-in Methods',
        summary:
          'C has no methods on objects; instead the standard library provides functions. Common headers include <stdio.h> for I/O, <stdlib.h> for memory/conversion, and <string.h> for strings.',
        snippet: `#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    char s[] = "hello";\n    printf("%zu\\n", strlen(s));\n    return 0;\n}`,
      },
      {
        category: 'Commonly Used Libraries',
        summary:
          'Core headers: <stdio.h> (I/O), <stdlib.h> (memory, qsort, atoi), <string.h> (string ops), <math.h> (math), <ctype.h> (character tests), <time.h> (time). Link -lm for math on some systems.',
        snippet: `#include <math.h>\n#include <stdio.h>\n\nint main(void) {\n    printf("%.0f\\n", sqrt(81.0));\n    return 0;\n}`,
      },
    ],
    methods: [
      {
        name: 'printf()',
        category: 'Built-in Methods',
        description:
          'Writes formatted output to standard output. Format specifiers like %d, %s, and %f control how values are printed.',
        syntax: 'int printf(const char *format, ...);',
        parameters: 'format — format string; ... — values matching the format specifiers',
        returnValue: 'Number of characters printed, or a negative value on error.',
        example: `#include <stdio.h>\nint main(void) {\n    int n = 42;\n    printf("Value: %d\\n", n);\n    return 0;\n}`,
        output: 'Value: 42',
      },
      {
        name: 'scanf()',
        category: 'Built-in Methods',
        description:
          'Reads formatted input from standard input. It stores converted values into the addresses you provide.',
        syntax: 'int scanf(const char *format, ...);',
        parameters: 'format — format string; ... — pointers to variables to receive input',
        returnValue: 'Number of input items successfully matched and assigned.',
        example: `#include <stdio.h>\nint main(void) {\n    int age = 0;\n    /* Suppose the user types: 25 */\n    scanf("%d", &age);\n    printf("%d\\n", age);\n    return 0;\n}`,
        output: '25',
      },
      {
        name: 'malloc()',
        category: 'Built-in Methods',
        description:
          'Allocates a block of uninitialized memory on the heap. The memory must be released with free() when no longer needed.',
        syntax: 'void *malloc(size_t size);',
        parameters: 'size — number of bytes to allocate',
        returnValue: 'Pointer to the allocated memory, or NULL if allocation fails.',
        example: `#include <stdio.h>\n#include <stdlib.h>\nint main(void) {\n    int *p = (int *)malloc(sizeof(int));\n    if (p) { *p = 7; printf("%d\\n", *p); free(p); }\n    return 0;\n}`,
        output: '7',
      },
      {
        name: 'free()',
        category: 'Built-in Methods',
        description:
          'Releases heap memory previously allocated by malloc(), calloc(), or realloc(). After freeing, the pointer should not be used.',
        syntax: 'void free(void *ptr);',
        parameters: 'ptr — pointer to memory to free (NULL is allowed and does nothing)',
        returnValue: 'None (void).',
        example: `#include <stdlib.h>\nint main(void) {\n    int *arr = (int *)malloc(3 * sizeof(int));\n    arr[0] = 1;\n    free(arr);\n    arr = NULL;\n    return 0;\n}`,
        output: '(no output; memory is released)',
      },
      {
        name: 'strlen()',
        category: 'Arrays and Strings',
        description:
          'Returns the length of a null-terminated string, not counting the terminating \'\\0\' character.',
        syntax: 'size_t strlen(const char *str);',
        parameters: 'str — pointer to a null-terminated string',
        returnValue: 'Number of characters before the null terminator (size_t).',
        example: `#include <stdio.h>\n#include <string.h>\nint main(void) {\n    printf("%zu\\n", strlen("hello"));\n    return 0;\n}`,
        output: '5',
      },
      {
        name: 'strcpy()',
        category: 'Arrays and Strings',
        description:
          'Copies a null-terminated source string into a destination buffer, including the terminator. The destination must be large enough.',
        syntax: 'char *strcpy(char *dest, const char *src);',
        parameters: 'dest — destination buffer; src — source null-terminated string',
        returnValue: 'Pointer to dest.',
        example: `#include <stdio.h>\n#include <string.h>\nint main(void) {\n    char dest[20];\n    strcpy(dest, "hello");\n    printf("%s\\n", dest);\n    return 0;\n}`,
        output: 'hello',
      },
      {
        name: 'strcmp()',
        category: 'Arrays and Strings',
        description:
          'Compares two null-terminated strings lexicographically by character value. Useful for ordering or equality checks.',
        syntax: 'int strcmp(const char *s1, const char *s2);',
        parameters: 's1 — first string; s2 — second string',
        returnValue: '0 if equal; negative if s1 < s2; positive if s1 > s2.',
        example: `#include <stdio.h>\n#include <string.h>\nint main(void) {\n    printf("%d\\n", strcmp("apple", "apple"));\n    printf("%d\\n", strcmp("apple", "banana") < 0);\n    return 0;\n}`,
        output: '0\n1',
      },
      {
        name: 'qsort()',
        category: 'Built-in Methods',
        description:
          'Sorts an array in place using the quicksort algorithm. You supply a comparison function that defines the ordering.',
        syntax: 'void qsort(void *base, size_t nitems, size_t size, int (*compar)(const void *, const void *));',
        parameters:
          'base — array to sort; nitems — element count; size — bytes per element; compar — comparison callback returning <0, 0, or >0',
        returnValue: 'None (void); the array is sorted in place.',
        example: `#include <stdio.h>\n#include <stdlib.h>\nint cmp(const void *a, const void *b) { return (*(int*)a - *(int*)b); }\nint main(void) {\n    int a[] = {3, 1, 2};\n    qsort(a, 3, sizeof(int), cmp);\n    printf("%d %d %d\\n", a[0], a[1], a[2]);\n    return 0;\n}`,
        output: '1 2 3',
      },
      {
        name: 'sprintf()',
        category: 'Built-in Methods',
        description:
          'Formats data into a character buffer like printf, but writes to a string instead of standard output. Ensure the buffer is large enough.',
        syntax: 'int sprintf(char *str, const char *format, ...);',
        parameters: 'str — destination buffer; format — format string; ... — values to format',
        returnValue: 'Number of characters written (excluding the null terminator), or negative on error.',
        example: `#include <stdio.h>\nint main(void) {\n    char buf[32];\n    sprintf(buf, "id=%d", 7);\n    printf("%s\\n", buf);\n    return 0;\n}`,
        output: 'id=7',
      },
      {
        name: 'sizeof (operator)',
        category: 'Built-in Methods',
        description:
          'Yields the size in bytes of a type or expression at compile time. It is an operator (not a function), though it is commonly used like one.',
        syntax: 'sizeof(type)  or  sizeof expression',
        parameters: 'type or expression — the type name or expression whose size is queried',
        returnValue: 'The size in bytes as a size_t value (compile-time constant in most cases).',
        example: `#include <stdio.h>\nint main(void) {\n    int x = 0;\n    printf("%zu\\n", sizeof(int));\n    printf("%zu\\n", sizeof x);\n    return 0;\n}`,
        output: '4\n4\n(output may vary by platform)',
      },
      {
        name: 'fgets()',
        category: 'Built-in Methods',
        description:
          'Reads a line (or up to n-1 characters) from a stream into a buffer. It keeps the newline if there is room, making it safer than gets().',
        syntax: 'char *fgets(char *str, int n, FILE *stream);',
        parameters: 'str — destination buffer; n — maximum characters to read including null; stream — input stream (e.g. stdin)',
        returnValue: 'Pointer to str on success, or NULL on end-of-file or error.',
        example: `#include <stdio.h>\nint main(void) {\n    char buf[20];\n    /* Suppose input is: Hello */\n    if (fgets(buf, sizeof(buf), stdin)) {\n        printf("%s", buf);\n    }\n    return 0;\n}`,
        output: 'Hello',
      },
      {
        name: 'memcpy()',
        category: 'Built-in Methods',
        description:
          'Copies a fixed number of bytes from a source memory block to a destination. The regions must not overlap (use memmove() if they might).',
        syntax: 'void *memcpy(void *dest, const void *src, size_t n);',
        parameters: 'dest — destination buffer; src — source buffer; n — number of bytes to copy',
        returnValue: 'Pointer to dest.',
        example: `#include <stdio.h>\n#include <string.h>\nint main(void) {\n    int src[3] = {1, 2, 3};\n    int dst[3];\n    memcpy(dst, src, sizeof(src));\n    printf("%d %d %d\\n", dst[0], dst[1], dst[2]);\n    return 0;\n}`,
        output: '1 2 3',
      },
    ],
  },
  {
    id: 'cpp',
    name: 'C++',
    tagline: 'C with classes, templates, and a powerful standard library.',
    accent: '#659AD2',
    topics: [
      {
        category: 'Basic Syntax',
        summary:
          'C++ builds on C with classes, templates, and the standard library. Programs typically start in main(). Use #include for headers and std:: for standard names (or a using declaration).',
        snippet: `#include <iostream>\n\nint main() {\n    std::cout << "Hello, C++!" << std::endl;\n    return 0;\n}`,
      },
      {
        category: 'Variables and Data Types',
        summary:
          'C++ is statically typed. It supports primitives (int, double, bool, char), auto type deduction, and rich standard types like std::string and containers.',
        snippet: `#include <string>\nint age = 20;\nauto pi = 3.14159;\nbool ok = true;\nstd::string name = "Ada";`,
      },
      {
        category: 'Operators',
        summary:
          'C++ includes arithmetic, comparison, logical, bitwise, assignment, and pointer operators. It also supports operator overloading for user-defined types.',
        snippet: `int a = 10, b = 3;\nint sum = a + b;\nbool same = (a == b);\na += 5; // 15`,
      },
      {
        category: 'Conditional Statements',
        summary:
          'Use if/else if/else and switch for branching. C++17 also allows an initializer inside if and switch (e.g., if (auto x = f(); x > 0)).',
        snippet: `int n = 7;\nif (n % 2 == 0) {\n    std::cout << "even";\n} else {\n    std::cout << "odd";\n}`,
      },
      {
        category: 'Loops',
        summary:
          'C++ offers for, while, do-while, and range-based for loops. Range-based for is the idiomatic way to iterate containers.',
        snippet: `#include <vector>\n#include <iostream>\nstd::vector<int> v = {1, 2, 3};\nfor (int x : v) {\n    std::cout << x << "\\n";\n}`,
      },
      {
        category: 'Arrays and Strings',
        summary:
          'Prefer std::vector for dynamic arrays and std::string for text. C-style arrays and char buffers still exist but require more manual care.',
        snippet: `#include <string>\n#include <vector>\nstd::vector<int> nums = {1, 2, 3};\nstd::string s = "hello";\nchar c = s[0]; // 'h'`,
      },
      {
        category: 'Functions',
        summary:
          'Functions support overloading, default arguments, references, and templates. Pass by const reference to avoid copies; return values are moved efficiently.',
        snippet: `#include <string>\nstd::string greet(const std::string &name) {\n    return "Hi, " + name;\n}\n// greet("Ada") -> "Hi, Ada"`,
      },
      {
        category: 'Object-Oriented Programming',
        summary:
          'C++ supports classes, encapsulation, inheritance, and polymorphism via virtual functions. RAII ties resource lifetime to object lifetime.',
        snippet: `#include <iostream>\nclass Animal {\npublic:\n    virtual void speak() const { std::cout << "...\\n"; }\n    virtual ~Animal() = default;\n};\nclass Dog : public Animal {\npublic:\n    void speak() const override { std::cout << "Woof\\n"; }\n};`,
      },
      {
        category: 'Built-in Methods',
        summary:
          'Standard containers and strings expose member functions like size(), push_back(), find(), and substr(). The <algorithm> header provides generic operations like std::sort.',
        snippet: `#include <algorithm>\n#include <vector>\nstd::vector<int> v = {3, 1, 2};\nstd::sort(v.begin(), v.end());\n// v is now {1, 2, 3}`,
      },
      {
        category: 'Commonly Used Libraries',
        summary:
          'Common headers: <iostream> (I/O), <vector>/<map>/<set> (containers), <string>, <algorithm> (sort, find), <memory> (smart pointers), <cmath>, <utility>.',
        snippet: `#include <algorithm>\n#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> v = {3, 1, 2};\n    std::sort(v.begin(), v.end());\n    std::cout << v.front();\n    return 0;\n}`,
      },
    ],
    methods: [
      {
        name: 'push_back()',
        category: 'Built-in Methods',
        description:
          'Appends a copy (or move) of an element to the end of a std::vector, increasing its size by one.',
        syntax: 'vec.push_back(value);',
        parameters: 'value — the element to append (copied or moved)',
        returnValue: 'None (void).',
        example: `#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> v = {1, 2};\n    v.push_back(3);\n    std::cout << v.back();\n    return 0;\n}`,
        output: '3',
      },
      {
        name: 'size()',
        category: 'Built-in Methods',
        description:
          'Returns the number of elements in a standard container or characters in a std::string.',
        syntax: 'container.size();',
        parameters: 'None.',
        returnValue: 'The element count as an unsigned size_type (e.g. size_t).',
        example: `#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> v = {10, 20, 30};\n    std::cout << v.size();\n    return 0;\n}`,
        output: '3',
      },
      {
        name: 'sort()',
        category: 'Built-in Methods',
        description:
          'std::sort sorts a range in place using an efficient comparison sort (typically introsort). Works on any random-access range.',
        syntax: 'std::sort(first, last);  // or std::sort(first, last, comp);',
        parameters: 'first, last — random-access iterators defining the range [first, last); comp — optional comparison',
        returnValue: 'None (void); the range is sorted in place.',
        example: `#include <algorithm>\n#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> v = {3, 1, 2};\n    std::sort(v.begin(), v.end());\n    std::cout << v[0] << v[1] << v[2];\n    return 0;\n}`,
        output: '123',
      },
      {
        name: 'substr()',
        category: 'Arrays and Strings',
        description:
          'Returns a new std::string that is a copy of a substring, starting at a position for a given length.',
        syntax: 'str.substr(pos, len);',
        parameters: 'pos — starting index; len — number of characters (defaults to end of string)',
        returnValue: 'A new std::string containing the substring.',
        example: `#include <iostream>\n#include <string>\nint main() {\n    std::string s = "hello world";\n    std::cout << s.substr(0, 5);\n    return 0;\n}`,
        output: 'hello',
      },
      {
        name: 'emplace_back()',
        category: 'Built-in Methods',
        description:
          'Constructs an element in place at the end of a container, avoiding an extra copy or move compared to push_back in some cases.',
        syntax: 'vec.emplace_back(args...);',
        parameters: 'args... — arguments forwarded to the element constructor',
        returnValue: 'None (void) before C++17; a reference to the new element in C++17+.',
        example: `#include <iostream>\n#include <string>\n#include <vector>\nint main() {\n    std::vector<std::string> v;\n    v.emplace_back("hello");\n    std::cout << v[0];\n    return 0;\n}`,
        output: 'hello',
      },
      {
        name: 'find()',
        category: 'Arrays and Strings',
        description:
          'Searches a std::string for the first occurrence of a substring or character and returns its position.',
        syntax: 'str.find(target);',
        parameters: 'target — string, character, or C-string to search for; optional pos — start index',
        returnValue: 'Index of the first match, or std::string::npos if not found.',
        example: `#include <iostream>\n#include <string>\nint main() {\n    std::string s = "banana";\n    std::cout << s.find("na") << "\\n";\n    std::cout << (s.find("zz") == std::string::npos);\n    return 0;\n}`,
        output: '2\n1',
      },
      {
        name: 'erase()',
        category: 'Built-in Methods',
        description:
          'Removes an element or a range of elements from a container or string, shifting later elements down.',
        syntax: 'container.erase(pos);  // or container.erase(first, last);',
        parameters: 'pos — iterator to element to remove; or first,last — iterator range to remove',
        returnValue: 'Iterator following the last removed element.',
        example: `#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> v = {1, 2, 3};\n    v.erase(v.begin() + 1);\n    std::cout << v[0] << " " << v[1];\n    return 0;\n}`,
        output: '1 3',
      },
      {
        name: 'begin() / end()',
        category: 'Built-in Methods',
        description:
          'Return iterators to the first element and one past the last element of a container. Together they define the range used by algorithms and range-based for.',
        syntax: 'container.begin();  container.end();',
        parameters: 'None.',
        returnValue: 'Iterator (or const_iterator) to the beginning / past-the-end position.',
        example: `#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> v = {5, 10};\n    for (auto it = v.begin(); it != v.end(); ++it) {\n        std::cout << *it << " ";\n    }\n    return 0;\n}`,
        output: '5 10',
      },
      {
        name: 'std::getline()',
        category: 'Built-in Methods',
        description:
          'Reads characters from an input stream into a std::string until a delimiter (newline by default) is reached. The delimiter is consumed but not stored.',
        syntax: 'std::getline(input, str);  // or std::getline(input, str, delim);',
        parameters: 'input — input stream; str — destination string; delim — optional delimiter character',
        returnValue: 'Reference to the input stream (tests as false on failure/EOF).',
        example: `#include <iostream>\n#include <sstream>\n#include <string>\nint main() {\n    std::istringstream in("hello world");\n    std::string line;\n    std::getline(in, line);\n    std::cout << line;\n    return 0;\n}`,
        output: 'hello world',
      },
      {
        name: 'std::stoi()',
        category: 'Built-in Methods',
        description:
          'Converts a std::string to an int. Throws std::invalid_argument if no conversion is possible, or std::out_of_range if the value is too large.',
        syntax: 'int std::stoi(const std::string &str, size_t *pos = nullptr, int base = 10);',
        parameters: 'str — string to convert; pos — optional pointer receiving index of first unconverted char; base — numeric base',
        returnValue: 'The converted int value.',
        example: `#include <iostream>\n#include <string>\nint main() {\n    int n = std::stoi("42");\n    std::cout << n + 8;\n    return 0;\n}`,
        output: '50',
      },
      {
        name: 'std::to_string()',
        category: 'Built-in Methods',
        description:
          'Converts a numeric value to its decimal std::string representation. Overloads exist for integral and floating-point types.',
        syntax: 'std::string std::to_string(value);',
        parameters: 'value — a numeric value (int, long, double, etc.)',
        returnValue: 'A std::string containing the textual representation of the value.',
        example: `#include <iostream>\n#include <string>\nint main() {\n    std::string s = std::to_string(123);\n    std::cout << s + "!";\n    return 0;\n}`,
        output: '123!',
      },
      {
        name: 'reserve()',
        category: 'Built-in Methods',
        description:
          'Requests that a vector (or string) allocate enough capacity for at least n elements. This can reduce reallocations when the final size is known.',
        syntax: 'vec.reserve(n);',
        parameters: 'n — minimum capacity to reserve',
        returnValue: 'None (void).',
        example: `#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> v;\n    v.reserve(100);\n    std::cout << (v.capacity() >= 100) << "\\n";\n    std::cout << v.size();\n    return 0;\n}`,
        output: '1\n0',
      },
    ],
  },
  {
    id: 'java',
    name: 'Java',
    tagline: 'A class-based, portable language with a rich standard library.',
    accent: '#C96B2C',
    topics: [
      {
        category: 'Basic Syntax',
        summary:
          'Java code lives inside classes. A runnable program defines a public static void main(String[] args) method. Statements end with semicolons and blocks use braces.',
        snippet: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, Java!");\n    }\n}`,
      },
      {
        category: 'Variables and Data Types',
        summary:
          'Java is statically typed. Primitives include int, long, double, boolean, and char. Reference types include String, arrays, and objects. Local variables can use var (Java 10+).',
        snippet: `int age = 20;\ndouble price = 19.99;\nboolean ready = true;\nString name = "Ada";`,
      },
      {
        category: 'Operators',
        summary:
          'Java provides arithmetic, comparison, logical (&& || !), bitwise, assignment, and ternary (?:) operators. + concatenates strings when one operand is a string.',
        snippet: `int a = 10, b = 3;\nint sum = a + b;\nboolean big = a > b;\nString msg = "n=" + a;`,
      },
      {
        category: 'Conditional Statements',
        summary:
          'Use if/else if/else for branching. switch works with primitives, enums, Strings, and modern switch expressions (Java 14+) that can return a value.',
        snippet: `int score = 85;\nif (score >= 90) {\n    System.out.println("A");\n} else if (score >= 80) {\n    System.out.println("B");\n} else {\n    System.out.println("C");\n}`,
      },
      {
        category: 'Loops',
        summary:
          'Java supports for, enhanced for-each, while, and do-while loops. break exits a loop and continue skips to the next iteration.',
        snippet: `int[] nums = {1, 2, 3};\nfor (int n : nums) {\n    System.out.println(n);\n}`,
      },
      {
        category: 'Arrays and Strings',
        summary:
          'Arrays have fixed length. String is immutable; methods like substring return new strings. For dynamic collections, use ArrayList and other classes from java.util.',
        snippet: `String s = "hello";\nSystem.out.println(s.substring(0, 2)); // "he"\nint[] arr = {1, 2, 3};\nSystem.out.println(arr.length); // 3`,
      },
      {
        category: 'Functions',
        summary:
          'In Java, functions are methods defined inside classes. They specify access, return type, name, and parameters. Overloading allows multiple methods with the same name but different signatures.',
        snippet: `public class MathUtil {\n    public static int add(int a, int b) {\n        return a + b;\n    }\n}\n// MathUtil.add(2, 3) -> 5`,
      },
      {
        category: 'Object-Oriented Programming',
        summary:
          'Java is object-oriented: classes encapsulate state and behavior, extends enables inheritance, interfaces define contracts, and overriding enables polymorphism.',
        snippet: `class Animal {\n    void speak() { System.out.println("..."); }\n}\nclass Dog extends Animal {\n    @Override\n    void speak() { System.out.println("Woof"); }\n}\n// new Dog().speak(); -> Woof`,
      },
      {
        category: 'Built-in Methods',
        summary:
          'Java\'s standard library provides methods on core types (String, Math, Arrays) and collection classes (ArrayList, HashMap). Streams (Java 8+) offer functional-style operations.',
        snippet: `import java.util.ArrayList;\nArrayList<String> list = new ArrayList<>();\nlist.add("Ada");\nSystem.out.println(list.size()); // 1`,
      },
      {
        category: 'Commonly Used Libraries',
        summary:
          'Common packages: java.util (collections, Scanner), java.io/java.nio (I/O), java.time (dates), java.util.stream (streams), java.net.http (HTTP client).',
        snippet: `import java.util.*;\nList<Integer> nums = Arrays.asList(3, 1, 2);\nCollections.sort(nums);\nSystem.out.println(nums); // [1, 2, 3]`,
      },
    ],
    methods: [
      {
        name: 'add()',
        category: 'Built-in Methods',
        description:
          'Appends an element to an ArrayList (or other List). The list grows automatically to accommodate new elements.',
        syntax: 'list.add(element);  // or list.add(index, element);',
        parameters: 'element — the value to add; index — optional insertion position',
        returnValue: 'boolean: true if the list changed as a result of the call.',
        example: `import java.util.ArrayList;\npublic class Main {\n    public static void main(String[] args) {\n        ArrayList<String> list = new ArrayList<>();\n        list.add("Ada");\n        System.out.println(list);\n    }\n}`,
        output: '[Ada]',
      },
      {
        name: 'size()',
        category: 'Built-in Methods',
        description:
          'Returns the number of elements currently stored in a collection such as an ArrayList or HashMap.',
        syntax: 'collection.size();',
        parameters: 'None.',
        returnValue: 'An int representing the number of elements.',
        example: `import java.util.ArrayList;\npublic class Main {\n    public static void main(String[] args) {\n        ArrayList<Integer> nums = new ArrayList<>();\n        nums.add(1); nums.add(2); nums.add(3);\n        System.out.println(nums.size());\n    }\n}`,
        output: '3',
      },
      {
        name: 'contains()',
        category: 'Built-in Methods',
        description:
          'Checks whether a collection contains a given element, using equals() for comparison.',
        syntax: 'collection.contains(object);',
        parameters: 'object — the element to look for',
        returnValue: 'boolean: true if the element is present, otherwise false.',
        example: `import java.util.ArrayList;\nimport java.util.Arrays;\npublic class Main {\n    public static void main(String[] args) {\n        ArrayList<String> list = new ArrayList<>(Arrays.asList("a", "b"));\n        System.out.println(list.contains("b"));\n        System.out.println(list.contains("z"));\n    }\n}`,
        output: 'true\nfalse',
      },
      {
        name: 'substring()',
        category: 'Arrays and Strings',
        description:
          'Returns a new string that is a portion of the original, from beginIndex (inclusive) to endIndex (exclusive). Strings are immutable in Java.',
        syntax: 'str.substring(beginIndex);  // or str.substring(beginIndex, endIndex);',
        parameters: 'beginIndex — start index (inclusive); endIndex — end index (exclusive, optional)',
        returnValue: 'A new String containing the specified range.',
        example: `public class Main {\n    public static void main(String[] args) {\n        String s = "hello world";\n        System.out.println(s.substring(0, 5));\n    }\n}`,
        output: 'hello',
      },
      {
        name: 'get()',
        category: 'Built-in Methods',
        description:
          'Returns the element at a specified position in a List, or the value mapped to a key in a Map.',
        syntax: 'list.get(index);  // or map.get(key);',
        parameters: 'index — position in a List; or key — key in a Map',
        returnValue: 'The element/value, or null for a Map if the key is absent.',
        example: `import java.util.ArrayList;\nimport java.util.Arrays;\npublic class Main {\n    public static void main(String[] args) {\n        ArrayList<String> list = new ArrayList<>(Arrays.asList("a", "b", "c"));\n        System.out.println(list.get(1));\n    }\n}`,
        output: 'b',
      },
      {
        name: 'put()',
        category: 'Built-in Methods',
        description:
          'Associates a value with a key in a Map. If the key already exists, its previous value is replaced.',
        syntax: 'map.put(key, value);',
        parameters: 'key — the key; value — the value to associate',
        returnValue: 'The previous value associated with the key, or null if none.',
        example: `import java.util.HashMap;\npublic class Main {\n    public static void main(String[] args) {\n        HashMap<String, Integer> map = new HashMap<>();\n        map.put("a", 1);\n        System.out.println(map.get("a"));\n    }\n}`,
        output: '1',
      },
      {
        name: 'equals()',
        category: 'Built-in Methods',
        description:
          'Compares two objects for logical equality. For String, it compares contents (unlike == which compares references).',
        syntax: 'object.equals(other);',
        parameters: 'other — the object to compare with',
        returnValue: 'boolean: true if the objects are logically equal.',
        example: `public class Main {\n    public static void main(String[] args) {\n        String a = new String("hi");\n        String b = new String("hi");\n        System.out.println(a.equals(b));\n        System.out.println(a == b);\n    }\n}`,
        output: 'true\nfalse',
      },
      {
        name: 'split()',
        category: 'Arrays and Strings',
        description:
          'Splits a string around matches of a regular expression and returns an array of substrings.',
        syntax: 'str.split(regex);  // or str.split(regex, limit);',
        parameters: 'regex — the delimiter pattern (regular expression); limit — optional max number of parts',
        returnValue: 'A String[] array of parts.',
        example: `public class Main {\n    public static void main(String[] args) {\n        String[] parts = "a,b,c".split(",");\n        System.out.println(parts[1]);\n    }\n}`,
        output: 'b',
      },
      {
        name: 'trim()',
        category: 'Arrays and Strings',
        description:
          'Returns a copy of the string with leading and trailing whitespace removed. It does not affect whitespace inside the string.',
        syntax: 'str.trim();',
        parameters: 'None.',
        returnValue: 'A new String with surrounding whitespace removed.',
        example: `public class Main {\n    public static void main(String[] args) {\n        String s = "  hello  ";\n        System.out.println(s.trim());\n    }\n}`,
        output: 'hello',
      },
      {
        name: 'length()',
        category: 'Arrays and Strings',
        description:
          'Returns the number of characters in a String. Note: for arrays use the length field (arr.length), and for collections use size().',
        syntax: 'str.length();',
        parameters: 'None.',
        returnValue: 'An int representing the number of characters.',
        example: `public class Main {\n    public static void main(String[] args) {\n        String s = "hello";\n        System.out.println(s.length());\n    }\n}`,
        output: '5',
      },
      {
        name: 'indexOf()',
        category: 'Arrays and Strings',
        description:
          'Returns the index of the first occurrence of a character or substring within a string, or -1 if not found.',
        syntax: 'str.indexOf(ch);  // or str.indexOf(str);',
        parameters: 'ch or str — the character or substring to search for; optional fromIndex',
        returnValue: 'An int index of the first match, or -1 if not found.',
        example: `public class Main {\n    public static void main(String[] args) {\n        String s = "banana";\n        System.out.println(s.indexOf("na"));\n        System.out.println(s.indexOf("zz"));\n    }\n}`,
        output: '2\n-1',
      },
      {
        name: 'remove()',
        category: 'Built-in Methods',
        description:
          'Removes an element from a List by index or by object value. For a Map, removes the mapping for a key.',
        syntax: 'list.remove(index);  // or list.remove(object);  // or map.remove(key);',
        parameters: 'index — position to remove; or object/key — the element or key to remove',
        returnValue: 'For List by index: the removed element. For object/key removal: a boolean or the previous value depending on type.',
        example: `import java.util.ArrayList;\nimport java.util.Arrays;\npublic class Main {\n    public static void main(String[] args) {\n        ArrayList<String> list = new ArrayList<>(Arrays.asList("a", "b", "c"));\n        list.remove(1);\n        System.out.println(list);\n    }\n}`,
        output: '[a, c]',
      },
      {
        name: 'String.format() / printf()',
        category: 'Built-in Methods',
        description:
          'Builds or prints a formatted string using placeholders like %s, %d, and %f. String.format returns the string; System.out.printf prints it.',
        syntax: 'String.format(format, args...);  // or System.out.printf(format, args...);',
        parameters: 'format — format string; args... — values to substitute',
        returnValue: 'String.format returns a formatted String; printf returns a PrintStream.',
        example: `public class Main {\n    public static void main(String[] args) {\n        String msg = String.format("Hi %s, you are %d", "Ada", 30);\n        System.out.println(msg);\n    }\n}`,
        output: 'Hi Ada, you are 30',
      },
    ],
  },
  {
    id: 'python',
    name: 'Python',
    tagline: 'Readable, versatile, and great for learning and building fast.',
    accent: '#3D7A57',
    topics: [
      {
        category: 'Basic Syntax',
        summary:
          'Python uses indentation to define blocks instead of braces. Statements usually end at the newline, and comments start with #. Code runs top to bottom.',
        snippet: `def greet(name):\n    # indented block\n    print(f"Hello, {name}!")\n\ngreet("Ada")`,
      },
      {
        category: 'Variables and Data Types',
        summary:
          'Python is dynamically typed: variables are names bound to objects. Common built-in types include int, float, bool, str, list, tuple, dict, and set.',
        snippet: `age = 20\nprice = 19.99\nready = True\nname = "Ada"\nitems = [1, 2, 3]`,
      },
      {
        category: 'Operators',
        summary:
          'Python supports arithmetic (+ - * / // % **), comparison, logical (and, or, not), membership (in), identity (is), and assignment operators.',
        snippet: `a, b = 10, 3\nprint(a + b)   # 13\nprint(a // b)  # 3\nprint(a ** b)  # 1000`,
      },
      {
        category: 'Conditional Statements',
        summary:
          'Use if, elif, and else for branching. Conditions rely on truthiness. Python 3.10+ also supports structural pattern matching with match/case.',
        snippet: `score = 85\nif score >= 90:\n    grade = "A"\nelif score >= 80:\n    grade = "B"\nelse:\n    grade = "C"\nprint(grade)`,
      },
      {
        category: 'Loops',
        summary:
          'Use for to iterate over sequences and while for condition-based repetition. break exits, continue skips, and loops may have an else clause that runs if not broken.',
        snippet: `for n in [1, 2, 3]:\n    print(n)\n\ncount = 0\nwhile count < 3:\n    count += 1`,
      },
      {
        category: 'Arrays and Strings',
        summary:
          'Python lists are dynamic arrays. Strings are immutable sequences of Unicode characters. Both support indexing, slicing, and iteration.',
        snippet: `nums = [1, 2, 3]\nnums.append(4)\n\ns = "hello"\nprint(s[1:4])  # "ell"`,
      },
      {
        category: 'Functions',
        summary:
          'Define functions with def. Python supports default arguments, keyword arguments, *args/**kwargs, and first-class functions. Use return to send a value back.',
        snippet: `def add(a, b=0):\n    return a + b\n\nprint(add(2, 3))  # 5\nprint(add(2))     # 2`,
      },
      {
        category: 'Object-Oriented Programming',
        summary:
          'Python supports classes, inheritance, and polymorphism. Methods receive self explicitly. Dataclasses and properties help build clean models.',
        snippet: `class Animal:\n    def speak(self):\n        return "..."\n\nclass Dog(Animal):\n    def speak(self):\n        return "Woof"\n\nprint(Dog().speak())`,
      },
      {
        category: 'Built-in Methods',
        summary:
          'Python provides rich built-ins for sequences, strings, dicts, and more. Common examples include len(), sorted(), range(), enumerate(), and list/string methods.',
        snippet: `nums = [3, 1, 2]\nprint(len(nums))\nprint(sorted(nums))\nprint(",".join(["a", "b"]))`,
      },
      {
        category: 'Commonly Used Libraries',
        summary:
          'Popular standard libraries include math, datetime, pathlib, json, random, and collections. The wider ecosystem includes requests, numpy, and pandas (installed separately).',
        snippet: `import math\nimport json\n\nprint(math.sqrt(81))\nprint(json.dumps({"a": 1}))`,
      },
    ],
    methods: [
      {
        name: 'append()',
        category: 'Built-in Methods',
        description:
          'Adds a single element to the end of a list in place. The list grows by one item.',
        syntax: 'list.append(element)',
        parameters: 'element — the value to add',
        returnValue: 'None (mutates the list in place).',
        example: `nums = [1, 2]\nnums.append(3)\nprint(nums)`,
        output: '[1, 2, 3]',
      },
      {
        name: 'len()',
        category: 'Built-in Methods',
        description:
          'Returns the number of items in an object such as a list, string, tuple, dict, or set.',
        syntax: 'len(obj)',
        parameters: 'obj — a sequence or collection that supports length',
        returnValue: 'An int representing the number of items.',
        example: `print(len([10, 20, 30]))\nprint(len("hello"))`,
        output: '3\n5',
      },
      {
        name: 'sort()',
        category: 'Built-in Methods',
        description:
          'Sorts a list in place in ascending order by default. Use reverse=True or a key function to customize ordering.',
        syntax: 'list.sort(key=None, reverse=False)',
        parameters: 'key — optional function returning a sort key; reverse — if True, sort descending',
        returnValue: 'None (mutates the list in place).',
        example: `nums = [3, 1, 2]\nnums.sort()\nprint(nums)`,
        output: '[1, 2, 3]',
      },
      {
        name: 'split()',
        category: 'Arrays and Strings',
        description:
          'Splits a string into a list of substrings using a delimiter. If no delimiter is given, splits on any whitespace.',
        syntax: 'str.split(sep=None, maxsplit=-1)',
        parameters: 'sep — delimiter string (optional); maxsplit — maximum number of splits (optional)',
        returnValue: 'A list of strings.',
        example: `s = "a,b,c"\nprint(s.split(","))`,
        output: "['a', 'b', 'c']",
      },
      {
        name: 'join()',
        category: 'Arrays and Strings',
        description:
          'Joins an iterable of strings into a single string, placing the separator between elements.',
        syntax: 'separator.join(iterable)',
        parameters: 'iterable — an iterable of strings to join',
        returnValue: 'A new string containing the joined result.',
        example: `parts = ["a", "b", "c"]\nprint("-".join(parts))`,
        output: 'a-b-c',
      },
      {
        name: 'get()',
        category: 'Built-in Methods',
        description:
          'Returns the value for a key in a dictionary. If the key is missing, it returns a default value instead of raising KeyError.',
        syntax: 'dict.get(key, default=None)',
        parameters: 'key — key to look up; default — value to return if key is missing',
        returnValue: 'The mapped value, or default (None if not provided).',
        example: `user = {"name": "Ada"}\nprint(user.get("name"))\nprint(user.get("age", 0))`,
        output: 'Ada\n0',
      },
      {
        name: 'strip()',
        category: 'Arrays and Strings',
        description:
          'Returns a copy of the string with leading and trailing whitespace (or specified characters) removed.',
        syntax: 'str.strip(chars=None)',
        parameters: 'chars — optional string of characters to remove; defaults to whitespace',
        returnValue: 'A new stripped string.',
        example: `s = "  hello  "\nprint(s.strip())`,
        output: 'hello',
      },
      {
        name: 'replace()',
        category: 'Arrays and Strings',
        description:
          'Returns a copy of the string where occurrences of a substring are replaced with another substring.',
        syntax: 'str.replace(old, new, count=-1)',
        parameters: 'old — substring to find; new — replacement; count — optional max replacements',
        returnValue: 'A new string with replacements applied.',
        example: `s = "hello world"\nprint(s.replace("world", "Python"))`,
        output: 'hello Python',
      },
      {
        name: 'range()',
        category: 'Built-in Methods',
        description:
          'Produces an immutable sequence of integers, commonly used for looping a specific number of times. It generates values lazily.',
        syntax: 'range(stop)  # or range(start, stop, step)',
        parameters: 'start — starting value (default 0); stop — end value (exclusive); step — increment (default 1)',
        returnValue: 'A range object representing the sequence.',
        example: `print(list(range(1, 5)))\nprint(list(range(0, 6, 2)))`,
        output: '[1, 2, 3, 4]\n[0, 2, 4]',
      },
      {
        name: 'dict.items()',
        category: 'Built-in Methods',
        description:
          'Returns a view object of a dictionary\'s key-value pairs as tuples. Useful for iterating over both keys and values.',
        syntax: 'dict.items()',
        parameters: 'None.',
        returnValue: 'A dict_items view of (key, value) pairs.',
        example: `user = {"name": "Ada", "age": 30}\nfor k, v in user.items():\n    print(k, v)`,
        output: 'name Ada\nage 30',
      },
      {
        name: 'enumerate()',
        category: 'Built-in Methods',
        description:
          'Wraps an iterable and yields pairs of (index, value). Handy when you need both the position and the item in a loop.',
        syntax: 'enumerate(iterable, start=0)',
        parameters: 'iterable — any iterable; start — starting index value (default 0)',
        returnValue: 'An enumerate iterator yielding (index, value) tuples.',
        example: `names = ["a", "b"]\nfor i, name in enumerate(names):\n    print(i, name)`,
        output: '0 a\n1 b',
      },
      {
        name: 'pop()',
        category: 'Built-in Methods',
        description:
          'Removes and returns an item from a list (last by default) or a value from a dict by key. Raises an error if the index/key is missing and no default is given (for dict).',
        syntax: 'list.pop(index=-1)  # or dict.pop(key, default)',
        parameters: 'index — position to remove from a list; or key/default for a dict',
        returnValue: 'The removed element/value.',
        example: `nums = [10, 20, 30]\nlast = nums.pop()\nprint(last)\nprint(nums)`,
        output: '30\n[10, 20]',
      },
    ],
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    tagline: 'The language of the web, from browsers to servers.',
    accent: '#B08900',
    topics: [
      {
        category: 'Basic Syntax',
        summary:
          'JavaScript statements end with semicolons (optional but common) and blocks use braces. Code runs in browsers and in Node.js. Use // for line comments.',
        snippet: `function greet(name) {\n  // this is a comment\n  console.log(\`Hello, \${name}!\`);\n}\n\ngreet("Ada");`,
      },
      {
        category: 'Variables and Data Types',
        summary:
          'Use let for reassignable variables and const for bindings that should not be reassigned. Types are dynamic: number, string, boolean, null, undefined, object, symbol, bigint.',
        snippet: `const name = "Ada";\nlet age = 20;\nconst ok = true;\nconst items = [1, 2, 3];\nconst user = { name: "Ada" };`,
      },
      {
        category: 'Operators',
        summary:
          'JavaScript offers arithmetic, comparison (=== for strict equality), logical (&& || ! ??), ternary, spread (...), and optional chaining (?.) operators.',
        snippet: `const a = 10, b = 3;\nconsole.log(a + b);      // 13\nconsole.log(a === "10"); // false\nconsole.log(a ?? 0);     // 10`,
      },
      {
        category: 'Conditional Statements',
        summary:
          'Use if/else if/else for branching and switch for matching discrete values. Ternary expressions are handy for simple conditional values.',
        snippet: `const score = 85;\nlet grade;\nif (score >= 90) grade = "A";\nelse if (score >= 80) grade = "B";\nelse grade = "C";\nconsole.log(grade);`,
      },
      {
        category: 'Loops',
        summary:
          'JavaScript supports for, while, do...while, for...of (values in iterables), and for...in (keys in objects). Array methods like forEach/map are often preferred.',
        snippet: `const nums = [1, 2, 3];\nfor (const n of nums) {\n  console.log(n);\n}`,
      },
      {
        category: 'Arrays and Strings',
        summary:
          'Arrays are dynamic, ordered lists. Strings are immutable sequences of UTF-16 code units. Both have many built-in methods; arrays are central to idiomatic JS.',
        snippet: `const nums = [1, 2, 3];\nnums.push(4);\n\nconst s = "hello";\nconsole.log(s.slice(1, 4)); // "ell"`,
      },
      {
        category: 'Functions',
        summary:
          'Functions can be declared, expressed, or written as arrows. They are first-class values, support default/rest parameters, and closures capture surrounding scope.',
        snippet: `const add = (a, b = 0) => a + b;\nconsole.log(add(2, 3)); // 5\nconsole.log(add(2));    // 2`,
      },
      {
        category: 'Object-Oriented Programming',
        summary:
          'JavaScript uses prototype-based objects. class syntax provides a familiar way to define constructors, methods, inheritance (extends), and encapsulation (#private fields).',
        snippet: `class Animal {\n  speak() { return "..."; }\n}\nclass Dog extends Animal {\n  speak() { return "Woof"; }\n}\nconsole.log(new Dog().speak());`,
      },
      {
        category: 'Built-in Methods',
        summary:
          'Arrays and objects ship with powerful built-ins like map, filter, reduce, Object.keys, and JSON utilities. These enable expressive, functional-style code.',
        snippet: `const nums = [1, 2, 3];\nconst doubled = nums.map(n => n * 2);\nconsole.log(doubled); // [2, 4, 6]`,
      },
      {
        category: 'Commonly Used Libraries',
        summary:
          'In browsers you use Web APIs (DOM, fetch). In Node.js, built-ins include fs, path, and http. Popular packages (via npm) include React, lodash, and express.',
        snippet: `// Browser / modern runtimes:\nconst data = { a: 1 };\nconst json = JSON.stringify(data);\nconsole.log(json); // {"a":1}`,
      },
    ],
    methods: [
      {
        name: 'push()',
        category: 'Built-in Methods',
        description:
          'Adds one or more elements to the end of an array and updates its length. It mutates the original array.',
        syntax: 'array.push(element1, /* ... , */ elementN)',
        parameters: 'element1..N — elements to append',
        returnValue: 'The new length of the array.',
        example: `const nums = [1, 2];\nnums.push(3);\nconsole.log(nums);`,
        output: '[1, 2, 3]',
      },
      {
        name: 'map()',
        category: 'Built-in Methods',
        description:
          'Creates a new array filled with the results of calling a function on every element of the original array. It does not mutate the original.',
        syntax: 'array.map((element, index, array) => newValue)',
        parameters: 'callback — function applied to each element; receives (element, index, array)',
        returnValue: 'A new array with transformed elements.',
        example: `const nums = [1, 2, 3];\nconst doubled = nums.map(n => n * 2);\nconsole.log(doubled);`,
        output: '[2, 4, 6]',
      },
      {
        name: 'filter()',
        category: 'Built-in Methods',
        description:
          'Creates a new array containing only elements for which the callback returns a truthy value.',
        syntax: 'array.filter((element, index, array) => condition)',
        parameters: 'callback — predicate function; receives (element, index, array)',
        returnValue: 'A new array of elements that passed the test (may be empty).',
        example: `const nums = [1, 2, 3, 4];\nconst evens = nums.filter(n => n % 2 === 0);\nconsole.log(evens);`,
        output: '[2, 4]',
      },
      {
        name: 'reduce()',
        category: 'Built-in Methods',
        description:
          'Reduces an array to a single value by applying a callback accumulator against each element from left to right.',
        syntax: 'array.reduce((accumulator, element) => nextAcc, initialValue)',
        parameters: 'callback — reducer function (accumulator, element, index, array); initialValue — starting value',
        returnValue: 'The final accumulated value.',
        example: `const nums = [1, 2, 3, 4];\nconst sum = nums.reduce((acc, n) => acc + n, 0);\nconsole.log(sum);`,
        output: '10',
      },
      {
        name: 'slice()',
        category: 'Arrays and Strings',
        description:
          'Returns a shallow copy of a portion of an array or string into a new array/string, without modifying the original.',
        syntax: 'array.slice(start, end)  // or str.slice(start, end)',
        parameters: 'start — begin index (inclusive); end — end index (exclusive, optional)',
        returnValue: 'A new array or string containing the extracted portion.',
        example: `const arr = [1, 2, 3, 4];\nconsole.log(arr.slice(1, 3));\nconsole.log("hello".slice(0, 2));`,
        output: '[2, 3]\n"he"',
      },
      {
        name: 'splice()',
        category: 'Built-in Methods',
        description:
          'Changes an array in place by removing, replacing, or inserting elements at a given index.',
        syntax: 'array.splice(start, deleteCount, item1, /* ... */)',
        parameters: 'start — index to begin; deleteCount — number of elements to remove; item1.. — elements to insert',
        returnValue: 'An array containing the removed elements.',
        example: `const arr = [1, 2, 3, 4];\nconst removed = arr.splice(1, 2);\nconsole.log(removed);\nconsole.log(arr);`,
        output: '[2, 3]\n[1, 4]',
      },
      {
        name: 'includes()',
        category: 'Built-in Methods',
        description:
          'Determines whether an array or string contains a given value, returning true or false.',
        syntax: 'array.includes(value)  // or str.includes(searchString)',
        parameters: 'value/searchString — the value to search for; optional fromIndex',
        returnValue: 'boolean: true if found, otherwise false.',
        example: `console.log([1, 2, 3].includes(2));\nconsole.log("hello".includes("ell"));`,
        output: 'true\ntrue',
      },
      {
        name: 'find()',
        category: 'Built-in Methods',
        description:
          'Returns the first element in an array that satisfies the provided testing function. If none match, returns undefined.',
        syntax: 'array.find((element, index, array) => condition)',
        parameters: 'callback — predicate function tested on each element',
        returnValue: 'The first matching element, or undefined if not found.',
        example: `const nums = [5, 12, 8];\nconst found = nums.find(n => n > 10);\nconsole.log(found);`,
        output: '12',
      },
      {
        name: 'forEach()',
        category: 'Built-in Methods',
        description:
          'Executes a provided function once for each array element. It is used for side effects and does not return a new array.',
        syntax: 'array.forEach((element, index, array) => { /* ... */ })',
        parameters: 'callback — function to run for each element',
        returnValue: 'undefined.',
        example: `const nums = [1, 2, 3];\nnums.forEach(n => console.log(n * 2));`,
        output: '2\n4\n6',
      },
      {
        name: 'Object.keys()',
        category: 'Built-in Methods',
        description:
          'Returns an array of a given object\'s own enumerable string-keyed property names.',
        syntax: 'Object.keys(obj)',
        parameters: 'obj — the object whose keys to retrieve',
        returnValue: 'An array of strings representing the object\'s keys.',
        example: `const user = { name: "Ada", age: 30 };\nconsole.log(Object.keys(user));`,
        output: "['name', 'age']",
      },
      {
        name: 'JSON.parse()',
        category: 'Built-in Methods',
        description:
          'Parses a JSON-formatted string and constructs the JavaScript value or object it describes. Throws if the string is not valid JSON.',
        syntax: 'JSON.parse(text)',
        parameters: 'text — a valid JSON string',
        returnValue: 'The corresponding JavaScript value (object, array, number, string, etc.).',
        example: `const json = '{"name":"Ada","age":30}';\nconst obj = JSON.parse(json);\nconsole.log(obj.name);`,
        output: 'Ada',
      },
      {
        name: 'JSON.stringify()',
        category: 'Built-in Methods',
        description:
          'Converts a JavaScript value to a JSON string. Useful for saving data or sending it over a network.',
        syntax: 'JSON.stringify(value, replacer?, space?)',
        parameters: 'value — the value to serialize; replacer — optional filter; space — optional indentation',
        returnValue: 'A JSON-formatted string (or undefined for unsupported top-level values like undefined).',
        example: `const obj = { name: "Ada", age: 30 };\nconsole.log(JSON.stringify(obj));`,
        output: '{"name":"Ada","age":30}',
      },
      {
        name: 'trim()',
        category: 'Arrays and Strings',
        description:
          'Returns a new string with whitespace removed from both ends. The original string is not changed.',
        syntax: 'str.trim()',
        parameters: 'None.',
        returnValue: 'A new trimmed string.',
        example: `const s = "  hello  ";\nconsole.log(s.trim());`,
        output: 'hello',
      },
      {
        name: 'split()',
        category: 'Arrays and Strings',
        description:
          'Divides a string into an array of substrings based on a separator pattern (string or regular expression).',
        syntax: 'str.split(separator, limit?)',
        parameters: 'separator — string or regex to split on; limit — optional maximum number of splits',
        returnValue: 'An array of strings.',
        example: `const s = "a,b,c";\nconsole.log(s.split(","));`,
        output: "['a', 'b', 'c']",
      },
    ],
  },
];
