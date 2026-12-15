// go run recommendation-recall.go
// 多路召回的最小示例。只使用标准库，模拟属性相似和协同两路。
// 输入是预筛过的候选和按用户、时间排好的浏览记录。这里不接数据库。
package main

import (
	"context"
	"fmt"
	"log"
	"sort"
	"sync"
)

type View struct {
	ID     int
	Minute int // 距离同一时间原点的分钟数
}

type Candidate struct {
	ID      int
	Score   int
	Sources []string
}

type Input struct {
	Similar []Candidate
	Pairs   map[int]map[int]int // seed -> candidate -> 去重人数
	Exclude map[int]bool
}

type Lane struct {
	Name   string
	Recall func(context.Context, Input) ([]Candidate, error)
}

// 对每位用户先去重，再把各用户的结果累加。输入按用户分组，每组按时间升序。
func countPairs(history [][]View, seeds map[int]bool, window int) map[int]map[int]int {
	counts := make(map[int]map[int]int)
	for _, views := range history {
		seen := make(map[[2]int]bool)
		for i, a := range views {
			if !seeds[a.ID] {
				continue
			}
			for _, b := range views[i+1:] {
				if b.Minute-a.Minute > window {
					break
				}
				key := [2]int{a.ID, b.ID}
				if a.ID == b.ID || seen[key] {
					continue
				}
				seen[key] = true
				if counts[a.ID] == nil {
					counts[a.ID] = make(map[int]int)
				}
				counts[a.ID][b.ID]++
			}
		}
	}
	return counts
}

func collab(ctx context.Context, in Input) ([]Candidate, error) {
	best := make(map[int]int)
	for _, hits := range in.Pairs {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		for id, n := range hits {
			if n < 3 {
				continue
			}
			score := 60 + 5*n
			if score > 100 {
				score = 100
			}
			if score > best[id] {
				best[id] = score
			}
		}
	}
	var items []Candidate
	for id, score := range best {
		items = append(items, Candidate{ID: id, Score: score})
	}
	// 示例按分数和 ID 固定协同输入顺序，便于比较两种配额。
	byScore(items)
	return items, nil
}

func byScore(items []Candidate) {
	sort.Slice(items, func(i, j int) bool {
		if items[i].Score == items[j].Score {
			return items[i].ID < items[j].ID
		}
		return items[i].Score > items[j].Score
	})
}

func run(ctx context.Context, lanes []Lane, in Input) map[string][]Candidate {
	out := make(map[string][]Candidate)
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, lane := range lanes {
		wg.Add(1)
		go func(l Lane) {
			defer wg.Done()
			items, err := l.Recall(ctx, in)
			if err != nil {
				log.Printf("%s: %v", l.Name, err)
				return
			}
			mu.Lock()
			out[l.Name] = items
			mu.Unlock()
		}(lane)
	}
	wg.Wait()
	return out
}

// 两路共用的 ID 先记全来源。示例里每一路内部都已经按 ID 去重。
func annotate(lanes []Lane, pools map[string][]Candidate, exclude map[int]bool) map[string][]Candidate {
	sources := make(map[int][]string)
	for _, l := range lanes {
		for _, c := range pools[l.Name] {
			if !exclude[c.ID] {
				sources[c.ID] = append(sources[c.ID], l.Name)
			}
		}
	}
	result := make(map[string][]Candidate)
	for _, l := range lanes {
		for _, c := range pools[l.Name] {
			if exclude[c.ID] {
				continue
			}
			c.Sources = sources[c.ID]
			result[l.Name] = append(result[l.Name], c)
		}
	}
	return result
}

// 硬配额按路序取候选。重复项不消耗当前这一路的名额。
func hard(lanes []Lane, pools map[string][]Candidate, quota map[string]int) []Candidate {
	seen := make(map[int]bool)
	var page []Candidate
	for _, l := range lanes {
		left := quota[l.Name]
		for _, c := range pools[l.Name] {
			if left <= 0 {
				break
			}
			if seen[c.ID] {
				continue
			}
			seen[c.ID] = true
			page = append(page, c)
			left--
		}
	}
	return page
}

// 软配额先满足各路下限，余位按分数补齐。这里只演示两路，不含探索上限。
func soft(lanes []Lane, pools map[string][]Candidate, quota map[string]int, size int) []Candidate {
	var merged []Candidate
	added := make(map[int]bool)
	for _, l := range lanes {
		for _, c := range pools[l.Name] {
			if !added[c.ID] {
				merged = append(merged, c) // 同一 ID 保留路序靠前的分数
				added[c.ID] = true
			}
		}
	}
	byScore(merged)
	var page []Candidate
	used := make(map[int]bool)
	covered := make(map[string]int)
	add := func(c Candidate) {
		if used[c.ID] || len(page) == size {
			return
		}
		used[c.ID] = true
		page = append(page, c)
		for _, s := range c.Sources {
			covered[s]++
		}
	}
	for _, l := range lanes {
		for _, c := range merged {
			if covered[l.Name] >= quota[l.Name] {
				break
			}
			for _, s := range c.Sources {
				if s == l.Name {
					add(c)
					break
				}
			}
		}
	}
	for _, c := range merged {
		add(c)
	}
	return page
}

func main() {
	// 6 位用户浏览了 7，之后分别有 6、5、3 位用户浏览了 17、31、46。
	// 第一位重复看 17，最后一位在第 31 分钟才看 46。
	history := [][]View{
		{{7, 0}, {17, 1}, {17, 2}, {31, 5}, {46, 30}},
		{{7, 0}, {17, 3}, {31, 7}, {46, 8}},
		{{7, 0}, {31, 1}, {17, 4}, {46, 15}},
		{{7, 0}, {17, 2}, {31, 4}},
		{{7, 0}, {17, 7}, {31, 9}},
		{{7, 0}, {17, 1}, {46, 31}},
	}
	in := Input{
		Similar: []Candidate{{ID: 12, Score: 95}, {ID: 17, Score: 92}, {ID: 23, Score: 83}},
		Pairs:   countPairs(history, map[int]bool{7: true}, 30),
		Exclude: map[int]bool{},
	}
	lanes := []Lane{
		{"similar", func(_ context.Context, in Input) ([]Candidate, error) { return in.Similar, nil }},
		{"collab", collab},
	}
	pools := annotate(lanes, run(context.Background(), lanes, in), in.Exclude)
	for _, l := range lanes {
		fmt.Printf("%s:", l.Name)
		for _, c := range pools[l.Name] {
			fmt.Printf(" %d(%d)", c.ID, c.Score)
		}
		fmt.Println()
	}
	quota := map[string]int{"similar": 2, "collab": 2}
	printIDs := func(name string, items []Candidate) {
		fmt.Print(name)
		for _, c := range items {
			fmt.Printf(" %d", c.ID)
		}
		fmt.Println()
	}
	printIDs("hard:", hard(lanes, pools, quota))
	printIDs("soft:", soft(lanes, pools, quota, 4))
}
