import type { ProgramLang } from './engine/languages';

export const SAMPLE_INPUTS = `3
80 90 70
---
2
40 40
---
3
10 20 30
---
4
75 75 75 75`;

export const PROGRAM_SAMPLES: Record<ProgramLang, string> = {
  python: `n = int(input())
marks = [int(x) for x in input().split()]
total = 0
for i in range(n):
    total = total + marks[i]
average = total / n
if average >= 75:
    print("distinction", round(average, 1))
elif average >= 40:
    print("pass", round(average, 1))
else:
    print("fail", round(average, 1))
`,
  c: `#include <stdio.h>

int main(void) {
    int n, marks[100], total = 0;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &marks[i]);
        total = total + marks[i];
    }
    double average = (double) total / n;
    if (average >= 75) printf("distinction %.1f\\n", average);
    else if (average >= 40) printf("pass %.1f\\n", average);
    else printf("fail %.1f\\n", average);
    return 0;
}
`,
  cpp: `#include <cstdio>
#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n, total = 0;
    cin >> n;
    vector<int> marks(n);
    for (int i = 0; i < n; i++) {
        cin >> marks[i];
        total = total + marks[i];
    }
    double average = (double) total / n;
    if (average >= 75) printf("distinction %.1f\\n", average);
    else if (average >= 40) printf("pass %.1f\\n", average);
    else printf("fail %.1f\\n", average);
}
`,
  java: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), total = 0;
        for (int i = 0; i < n; i++) {
            total = total + in.nextInt();
        }
        double average = (double) total / n;
        if (average >= 75) System.out.printf("distinction %.1f%n", average);
        else if (average >= 40) System.out.printf("pass %.1f%n", average);
        else System.out.printf("fail %.1f%n", average);
    }
}
`,
};
