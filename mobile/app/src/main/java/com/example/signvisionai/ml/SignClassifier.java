package com.example.signvisionai.ml;

import java.io.*;
import java.util.*;

abstract class SignClassifier {
    final List<String> labels;
    SignClassifier(List<String> labels) { this.labels = Collections.unmodifiableList(labels); }
    abstract double[] scores(double[] features);

    private static double[] doubles(DataInputStream input, int length) throws IOException {
        double[] values = new double[length];
        for (int i = 0; i < length; i++) values[i] = input.readDouble();
        return values;
    }

    static SignClassifier load(InputStream source, boolean neural) throws IOException {
        try (DataInputStream input = new DataInputStream(new BufferedInputStream(source))) {
            int classes = input.readInt();
            List<String> labels = new ArrayList<>();
            for (int i = 0; i < classes; i++) labels.add(String.valueOf((char) input.readInt()));
            if (neural) {
                int width = input.readInt();
                double[] mean = doubles(input,width), scale = doubles(input,width);
                int layers = input.readInt();
                double[][] weights = new double[layers][], biases = new double[layers][];
                for (int l = 0; l < layers; l++) {
                    int outputs = input.readInt();
                    weights[l] = doubles(input,width * outputs);
                    biases[l] = doubles(input,outputs);
                    width = outputs;
                }
                return new SignClassifier(labels) {
                    double[] scores(double[] features) {
                        double[] values = features.clone();
                        for (int i = 0; i < values.length; i++) values[i] = (values[i]-mean[i])/scale[i];
                        for (int l = 0; l < layers; l++) {
                            double[] next = biases[l].clone();
                            for (int i = 0; i < values.length; i++)
                                for (int j = 0; j < next.length; j++)
                                    next[j] += values[i] * weights[l][i * next.length+j];
                            if (l < layers-1)
                                for (int j = 0; j < next.length; j++) next[j] = Math.max(0,next[j]);
                            values = next;
                        }
                        double max = Double.NEGATIVE_INFINITY, sum = 0;
                        for (double x : values) max = Math.max(max,x);
                        for (int i = 0; i < values.length; i++) sum += values[i] = Math.exp(values[i]-max);
                        for (int i = 0; i < values.length; i++) values[i] /= sum;
                        return values;
                    }
                };
            }
            Node[][] forest = new Node[input.readInt()][];
            for (int t = 0; t < forest.length; t++) {
                forest[t] = new Node[input.readInt()];
                for (int i = 0; i < forest[t].length; i++) {
                    Node n = forest[t][i] = new Node();
                    n.left = input.readInt(); n.right = input.readInt();
                    n.feature = input.readInt(); n.threshold = input.readDouble();
                    if (n.left < 0) n.leaf = doubles(input,classes);
                }
            }
            return new SignClassifier(labels) {
                double[] scores(double[] x) {
                    double[] scores = new double[classes];
                    for (Node[] tree : forest) {
                        Node n = tree[0];
                        while (n.left >= 0) n = tree[(float)x[n.feature] <= n.threshold ? n.left : n.right];
                        for (int j = 0; j < classes; j++) scores[j] += n.leaf[j] / forest.length;
                    }
                    return scores;
                }
            };
        }
    }
    private static final class Node {
        int left, right, feature;
        double threshold;
        double[] leaf;
    }
}
